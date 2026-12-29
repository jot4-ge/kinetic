import type {
  CamadaDePersistencia,
  UsuarioRepositorio,
  PlanoRepositorio,
  ExercicioRepositorio,
  RegistroRepositorio,
  PesoRepositorio,
  AtividadeLivreRepositorio,
  BackupRepositorio,
} from "../contratos"
import type {
  UsuarioId, PlanoId, ExercicioId, RegistroId, AtividadeLivreId,
  ISODate,
  PlanoAtivo,
} from "@/types"
import {
  parseUsuario,
  parsePlano,
  conferirRotinaInformada,
  planoAtivoSchema,
  parseExercicio,
  parseRegistroDeAderencia,
  parseRegistroDePeso,
  parseAtividadeLivre,
} from "@/types"
import { arquivarPlano } from "@/dominio/plano"
import type { RotinaIDB } from "./db"

function makeUsuarios(db: RotinaIDB): UsuarioRepositorio {
  return {
    async salvar(usuario) {
      conferirRotinaInformada(usuario)
      await db.put("usuarios", usuario)
    },
    async buscar(id: UsuarioId) {
      const raw = await db.get("usuarios", id)
      return raw ? parseUsuario(raw) : null
    },
  }
}

function makePlanos(db: RotinaIDB): PlanoRepositorio {
  return {
    async salvar(plano) {
      conferirRotinaInformada(plano)
      await db.put("planos", plano)
    },

    async buscar(id: PlanoId) {
      const raw = await db.get("planos", id)
      return raw ? parsePlano(raw) : null
    },

    // O(log n) via índice composto [usuario_id, vigencia.status] (ADR-0002).
    async buscarAtivo(usuarioId: UsuarioId): Promise<PlanoAtivo | null> {
      const raw = await db.getFromIndex("planos", "por_usuario_e_status", [usuarioId, "ativo"])
      if (!raw) return null
      const result = planoAtivoSchema.safeParse(raw)
      if (!result.success) throw result.error
      return result.data
    },

    async listarPorUsuario(usuarioId: UsuarioId) {
      const raws = await db.getAllFromIndex("planos", "por_usuario", usuarioId)
      const planos = raws.map(parsePlano)
      return planos.sort((a, b) => b.vigencia.inicio.localeCompare(a.vigencia.inicio))
    },

    // ADR-0002: troca atômica. Uma única transação readwrite sobre "planos"
    // garante que arquivar o atual e ativar o novo comitam juntos — nunca há um
    // estado persistido com zero ou dois Planos ativos. A leitura do atual
    // acontece DENTRO da transação (não de um snapshot anterior), então a
    // decisão de arquivar usa o estado corrente do store.
    async arquivarEAtivar(novo: PlanoAtivo, dataArquivamento: ISODate) {
      conferirRotinaInformada(novo)
      const tx = db.transaction("planos", "readwrite")
      const atualRaw = await tx.store
        .index("por_usuario_e_status")
        .get([novo.usuario_id, "ativo"])

      if (atualRaw) {
        const atual = planoAtivoSchema.parse(atualRaw)
        // Guarda de idempotência: se o "ativo" corrente já é o próprio `novo`
        // (mesmo id), não faz sentido arquivá-lo contra si mesmo.
        if (atual.id !== novo.id) {
          await tx.store.put(arquivarPlano(atual, dataArquivamento))
        }
      }

      await tx.store.put(novo)
      await tx.done
    },
  }
}

function makeExercicios(db: RotinaIDB): ExercicioRepositorio {
  return {
    async salvar(exercicio) {
      await db.put("exercicios", exercicio)
    },

    async salvarLote(exercicios) {
      const tx = db.transaction("exercicios", "readwrite")
      await Promise.all([...exercicios.map(e => tx.store.put(e)), tx.done])
    },

    async buscar(id: ExercicioId) {
      const raw = await db.get("exercicios", id)
      return raw ? parseExercicio(raw) : null
    },

    async listarTodos() {
      const raws = await db.getAll("exercicios")
      return raws.map(parseExercicio)
    },
  }
}

function makeRegistros(db: RotinaIDB): RegistroRepositorio {
  return {
    async salvar(registro) {
      // ADR-0008: o adapter persiste o registro exatamente como recebido.
      // data é imutável e editado_em deve ser atualizado pelo chamador antes de salvar.
      await db.put("registros_aderencia", registro)
    },

    async buscar(id: RegistroId) {
      const raw = await db.get("registros_aderencia", id)
      return raw ? parseRegistroDeAderencia(raw) : null
    },

    async buscarPorData(usuarioId: UsuarioId, data: ISODate) {
      const raw = await db.getFromIndex(
        "registros_aderencia",
        "por_usuario_e_data",
        [usuarioId, data],
      )
      return raw ? parseRegistroDeAderencia(raw) : null
    },

    async listarPorPeriodo(usuarioId: UsuarioId, de: ISODate, ate: ISODate) {
      const range = IDBKeyRange.bound([usuarioId, de], [usuarioId, ate])
      const raws = await db.getAllFromIndex("registros_aderencia", "por_usuario_e_data", range)
      return raws.map(parseRegistroDeAderencia)
    },

    async listarPorPlano(planoId: PlanoId) {
      // Range sobre [plano_id, ""] → [plano_id, "￿"] captura todas as datas.
      const range = IDBKeyRange.bound([planoId, ""], [planoId, "￿"])
      const raws = await db.getAllFromIndex("registros_aderencia", "por_plano_e_data", range)
      return raws.map(parseRegistroDeAderencia)
    },
  }
}

function makePesos(db: RotinaIDB): PesoRepositorio {
  return {
    // ADR-0018: garantia estrutural de "no máximo um por dia" — o upsert
    // acontece aqui, não no chamador. Lê o índice DENTRO da mesma transação
    // readwrite da escrita (mesmo princípio de PlanoRepositorio.arquivarEAtivar),
    // então a decisão create-vs-update usa o estado corrente do store, não um
    // snapshot anterior. Se já existe um registro para (usuario_id, data),
    // reaproveita seu id e criado_em; peso_kg e editado_em vêm do `registro` recebido.
    async salvar(registro) {
      const tx = db.transaction("registros_peso", "readwrite")
      const raw = await tx.store
        .index("por_usuario_e_data")
        .get([registro.usuario_id, registro.data])

      if (raw) {
        const existente = parseRegistroDePeso(raw)
        await tx.store.put({
          ...existente,
          peso_kg: registro.peso_kg,
          editado_em: registro.editado_em,
        })
      } else {
        await tx.store.put(registro)
      }
      await tx.done
    },

    async buscarPorData(usuarioId, data) {
      const raw = await db.getFromIndex("registros_peso", "por_usuario_e_data", [usuarioId, data])
      return raw ? parseRegistroDePeso(raw) : null
    },

    async listarPorPeriodo(usuarioId, de, ate) {
      const range = IDBKeyRange.bound([usuarioId, de], [usuarioId, ate])
      const raws = await db.getAllFromIndex("registros_peso", "por_usuario_e_data", range)
      return raws.map(parseRegistroDePeso)
    },

    // Índice composto [usuario_id, data] retorna em ordem ascendente por data;
    // o mais recente é o último elemento do range do próprio usuário.
    async buscarMaisRecente(usuarioId) {
      const range = IDBKeyRange.bound([usuarioId, ""], [usuarioId, "￿"])
      const raws = await db.getAllFromIndex("registros_peso", "por_usuario_e_data", range)
      if (raws.length === 0) return null
      return parseRegistroDePeso(raws[raws.length - 1])
    },
  }
}

function makeAtividades(db: RotinaIDB): AtividadeLivreRepositorio {
  return {
    async salvar(atividade) {
      // Valida antes de gravar: a atividade vem de um formulário, não do Motor.
      await db.put("atividades_livres", parseAtividadeLivre(atividade))
    },

    async buscar(id: AtividadeLivreId) {
      const raw = await db.get("atividades_livres", id)
      return raw ? parseAtividadeLivre(raw) : null
    },

    async remover(id: AtividadeLivreId) {
      await db.delete("atividades_livres", id)
    },

    async listarPorPeriodo(usuarioId: UsuarioId, de: ISODate, ate: ISODate) {
      const range = IDBKeyRange.bound([usuarioId, de], [usuarioId, ate])
      const raws = await db.getAllFromIndex("atividades_livres", "por_usuario_e_data", range)
      return raws.map(parseAtividadeLivre)
    },
  }
}

// As cinco stores do Usuário (a de exercícios é estática e fica de fora).
const STORES_DO_USUARIO = ["usuarios", "planos", "registros_aderencia", "registros_peso", "atividades_livres"] as const

function makeBackup(db: RotinaIDB): BackupRepositorio {
  return {
    async lerTudo(usuarioId: UsuarioId) {
      const tx = db.transaction(STORES_DO_USUARIO, "readonly")
      // [id] < [id, qualquer data] < [id, []]: todas as datas do Usuário.
      const doUsuario = IDBKeyRange.bound([usuarioId], [usuarioId, []])
      const [usuario, planos, registros, pesos, atividades] = await Promise.all([
        tx.objectStore("usuarios").get(usuarioId),
        tx.objectStore("planos").index("por_usuario").getAll(usuarioId),
        tx.objectStore("registros_aderencia").index("por_usuario_e_data").getAll(doUsuario),
        tx.objectStore("registros_peso").index("por_usuario_e_data").getAll(doUsuario),
        tx.objectStore("atividades_livres").index("por_usuario_e_data").getAll(doUsuario),
      ])
      await tx.done
      return { usuario: usuario ?? null, planos, registros, pesos, atividades }
    },

    async substituirTudo(conteudo) {
      const tx = db.transaction(STORES_DO_USUARIO, "readwrite")
      // Depois de um abort, todos os pedidos pendentes rejeitam (AbortError);
      // o erro que importa é o primeiro. Cada pedido ganha um catch ao nascer,
      // para os demais não virarem rejeições sem tratamento.
      const pedidos: Promise<unknown>[] = []
      const pedir = (p: Promise<unknown>) => {
        p.catch(() => undefined)
        pedidos.push(p)
      }
      try {
        // Todos os pedidos saem de uma vez, sem await no meio: a transação
        // não fecha antes do último put. Erro em qualquer um aborta tudo.
        for (const s of STORES_DO_USUARIO) pedir(tx.objectStore(s).clear())
        pedir(tx.objectStore("usuarios").put(conteudo.usuario))
        for (const p of conteudo.planos) pedir(tx.objectStore("planos").put(p))
        for (const r of conteudo.registros) pedir(tx.objectStore("registros_aderencia").put(r))
        for (const p of conteudo.pesos) pedir(tx.objectStore("registros_peso").put(p))
        for (const a of conteudo.atividades) pedir(tx.objectStore("atividades_livres").put(a))
        await Promise.all([...pedidos, tx.done])
      } catch (e) {
        // Um put que lança na hora (objeto sem chave) não aborta sozinho a
        // transação: sem este abort, os clear() já pedidos seriam gravados.
        try {
          tx.abort()
        } catch {
          // já abortada pelo próprio IndexedDB
        }
        await tx.done.catch(() => undefined)
        throw e
      }
    },
  }
}

export function createIdbAdapter(db: RotinaIDB): CamadaDePersistencia {
  return {
    usuarios:   makeUsuarios(db),
    planos:     makePlanos(db),
    exercicios: makeExercicios(db),
    registros:  makeRegistros(db),
    pesos:      makePesos(db),
    atividades: makeAtividades(db),
    backup:     makeBackup(db),
  }
}
