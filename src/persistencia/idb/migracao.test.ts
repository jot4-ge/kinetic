// Migração do banco (ADR-0023): abrir um banco no formato ANTERIOR (v1 e v2,
// criado aqui pelo mesmo upgrade que aquelas versões rodavam) com o openDb atual
// precisa preservar tudo e só acrescentar o store atividades_livres.
//
// Também cobre o AtividadeLivreRepositorio e o handler `blocking`.
import "fake-indexeddb/auto"

import { describe, it, expect } from "vitest"
import { openDB } from "idb"
import { openDb, DB_VERSION } from "./db"
import { createIdbAdapter } from "./adapter"
import type {
  AtividadeLivre, AtividadeLivreId, ISODate, ISOTimestamp, PlanoAtivo, PlanoId, RegistroDeAderencia,
  RegistroDePeso, RegistroId, RegistroPesoId, Usuario, UsuarioId,
} from "@/types"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import { gerarPlano } from "@/motor-geracao"

let contador = 0
const nome = () => `test-migracao-${++contador}`

const uid = "usuario-local" as UsuarioId
const ts = "2026-06-21T10:00:00.000Z" as ISOTimestamp

// Usuário como a v2 gravava: sem rotina_treino.
const usuario: Usuario = {
  id: uid,
  nome: "Atleta",
  email: "atleta@exemplo.com",
  peso_kg: 80,
  altura_cm: 178,
  idade: 28,
  sexo: "M",
  fator_atividade: "MuitoAtivo",
  objetivo: "Cutting",
  plano_ativo_id: "plano-1" as PlanoId,
  criado_em: ts,
}

const plano: PlanoAtivo = {
  id: "plano-1" as PlanoId,
  usuario_id: uid,
  autor_id: uid,
  criado_em: ts,
  vigencia: { status: "ativo", inicio: "2026-06-01" as ISODate },
  ...gerarPlano({ peso_kg: 80, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "MuitoAtivo", objetivo: "Cutting" }),
}

const registro: RegistroDeAderencia = {
  id: "reg-1" as RegistroId,
  usuario_id: uid,
  plano_id: plano.id,
  data: "2026-06-20" as ISODate,
  editado_em: null,
  registros_refeicao: [],
  agua_consumida_ml: 1500,
  treino_realizado: true,
  jj_realizado: true,
  checklist: {},
  registros_exercicio: [],
}

const peso: RegistroDePeso = {
  id: "peso-1" as RegistroPesoId,
  usuario_id: uid,
  data: "2026-06-20" as ISODate,
  peso_kg: 80.4,
  criado_em: ts,
  editado_em: null,
}

// O upgrade exatamente como as versões 1, 2 e 3 o rodavam (db.ts da época).
async function criarBancoAntigo(nomeDb: string, versao: 1 | 2 | 3) {
  const db = await openDB(nomeDb, versao, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore("usuarios", { keyPath: "id" })
        const planos = db.createObjectStore("planos", { keyPath: "id" })
        planos.createIndex("por_usuario", "usuario_id", { unique: false })
        planos.createIndex("por_usuario_e_status", ["usuario_id", "vigencia.status"], { unique: false })
        db.createObjectStore("exercicios", { keyPath: "id" })
        const registros = db.createObjectStore("registros_aderencia", { keyPath: "id" })
        registros.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
        registros.createIndex("por_plano_e_data", ["plano_id", "data"], { unique: false })
      }
      if (versao >= 2 && oldVersion < 2) {
        const pesos = db.createObjectStore("registros_peso", { keyPath: "id" })
        pesos.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
      }
      if (versao >= 3 && oldVersion < 3) {
        const atividades = db.createObjectStore("atividades_livres", { keyPath: "id" })
        atividades.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
      }
    },
  })
  await db.put("usuarios", usuario)
  await db.put("planos", plano)
  await db.put("registros_aderencia", registro)
  if (versao >= 2) await db.put("registros_peso", peso)
  db.close()
}

function atividade(id: string, data: string, horario = "10:00"): AtividadeLivre {
  return {
    id: id as AtividadeLivreId,
    usuario_id: uid,
    data: data as ISODate,
    atividade: { tipo: "JiuJitsu" },
    horario,
    duracao_min: 90,
    criado_em: ts,
    editado_em: null,
  }
}

describe("migração do banco para a v3", () => {
  it("a versão atual é a 3", () => {
    expect(DB_VERSION).toBe(3)
  })

  it("banco v2 abre na v3 com todos os dados intactos e o store novo vazio", async () => {
    const nomeDb = nome()
    await criarBancoAntigo(nomeDb, 2)

    const db = await openDb(nomeDb)
    expect(db.version).toBe(3)
    expect([...db.objectStoreNames].sort()).toEqual([
      "atividades_livres", "exercicios", "planos", "registros_aderencia", "registros_peso", "usuarios",
    ])

    const adapter = createIdbAdapter(db)
    // Usuário antigo, sem rotina_treino, continua passando na validação.
    expect(await adapter.usuarios.buscar(uid)).toEqual(usuario)
    expect(await adapter.planos.buscar(plano.id)).toEqual(plano)
    expect(await adapter.registros.buscarPorData(uid, registro.data)).toEqual(registro)
    expect(await adapter.pesos.buscarPorData(uid, peso.data)).toEqual(peso)
    expect(await adapter.atividades.listarPorPeriodo(uid, "2000-01-01" as ISODate, "2100-01-01" as ISODate)).toEqual([])
    // O seed do Banco de Opções roda no banco vazio de exercícios (comportamento de sempre).
    expect((await adapter.exercicios.listarTodos()).length).toBeGreaterThan(0)
    db.close()
  })

  it("banco v1 sobe direto para a v3 (passa pelos blocos 2 e 3)", async () => {
    const nomeDb = nome()
    await criarBancoAntigo(nomeDb, 1)
    const db = await openDb(nomeDb)
    expect(db.version).toBe(3)
    expect(db.objectStoreNames.contains("registros_peso")).toBe(true)
    expect(db.objectStoreNames.contains("atividades_livres")).toBe(true)
    expect(await createIdbAdapter(db).registros.buscar(registro.id)).toEqual(registro)
    db.close()
  })

  it.each([1, 2] as const)("banco v%i com exercícios antigos migra e sincroniza (ADR-0031)", async (versao) => {
    const nomeDb = nome()
    await criarBancoAntigo(nomeDb, versao)
    const antigo = await openDB(nomeDb, versao)
    await antigo.put("exercicios", { ...BANCO_EXERCICIOS[0], nome: "Nome antigo" })
    antigo.close()

    const db = await openDb(nomeDb)
    const adapter = createIdbAdapter(db)
    expect(db.version).toBe(3)
    expect(new Set(await adapter.exercicios.listarTodos())).toEqual(new Set(BANCO_EXERCICIOS))
    expect(await adapter.usuarios.buscar(uid)).toEqual(usuario)
    expect(await adapter.planos.buscar(plano.id)).toEqual(plano)
    expect(await adapter.registros.buscar(registro.id)).toEqual(registro)
    db.close()
  })

  it("reabrir um banco já na v3 não recria nada", async () => {
    const nomeDb = nome()
    const db1 = await openDb(nomeDb)
    await createIdbAdapter(db1).atividades.salvar(atividade("a", "2026-07-01"))
    db1.close()
    const db2 = await openDb(nomeDb)
    expect(await createIdbAdapter(db2).atividades.buscar("a" as AtividadeLivreId)).toEqual(atividade("a", "2026-07-01"))
    db2.close()
  })

  it("blocking: uma conexão aberta não trava uma versão mais nova", async () => {
    const nomeDb = nome()
    const antiga = await openDb(nomeDb)
    // Sem o handler, este open ficaria "blocked" até a conexão antiga fechar.
    const nova = await openDB(nomeDb, DB_VERSION + 1)
    expect(nova.version).toBe(DB_VERSION + 1)
    nova.close()
    expect(antiga.name).toBe(nomeDb)
  })
})

// ADR-0024: o Motor passa a gravar tem_jj = false e nada mais grava
// jj_realizado, sem mudar schema nem versão. Planos e Registros gravados antes
// (tem_jj true nas sessões de Seg/Qua, jj_realizado true) continuam válidos,
// intactos e convivem com os novos no mesmo banco.
describe("formato anterior ao ADR-0024 (tem_jj e jj_realizado legados)", () => {
  const planoAntigo: PlanoAtivo = {
    ...plano,
    sessoes_treino: plano.sessoes_treino.map((s) => ({
      ...s,
      tem_jj: s.dia_da_semana === "Segunda" || s.dia_da_semana === "Quarta",
    })),
  }

  it("o Motor atual grava tem_jj false em todas as sessões", () => {
    expect(plano.sessoes_treino.length).toBeGreaterThan(0)
    expect(plano.sessoes_treino.every((s) => s.tem_jj === false)).toBe(true)
    expect(planoAntigo.sessoes_treino.some((s) => s.tem_jj)).toBe(true)
  })

  it("banco v2 com Plano tem_jj true e Registro jj_realizado true abre na v3 sem reescrever nada", async () => {
    const nomeDb = nome()
    const antigo = await openDB(nomeDb, 2, {
      upgrade(db) {
        db.createObjectStore("usuarios", { keyPath: "id" })
        const planos = db.createObjectStore("planos", { keyPath: "id" })
        planos.createIndex("por_usuario", "usuario_id", { unique: false })
        planos.createIndex("por_usuario_e_status", ["usuario_id", "vigencia.status"], { unique: false })
        db.createObjectStore("exercicios", { keyPath: "id" })
        const registros = db.createObjectStore("registros_aderencia", { keyPath: "id" })
        registros.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
        registros.createIndex("por_plano_e_data", ["plano_id", "data"], { unique: false })
        const pesos = db.createObjectStore("registros_peso", { keyPath: "id" })
        pesos.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
      },
    })
    await antigo.put("usuarios", usuario)
    await antigo.put("planos", planoAntigo)
    await antigo.put("registros_aderencia", registro)
    antigo.close()

    const db = await openDb(nomeDb)
    expect(db.version).toBe(3)
    const adapter = createIdbAdapter(db)
    expect(await adapter.planos.buscar(planoAntigo.id)).toEqual(planoAntigo)
    expect((await adapter.registros.buscar(registro.id))?.jj_realizado).toBe(true)

    // Um Plano novo (tem_jj false) convive com o antigo no mesmo banco.
    const planoNovo: PlanoAtivo = { ...plano, id: "plano-2" as PlanoId }
    await adapter.planos.salvar(planoNovo)
    expect(await adapter.planos.buscar(planoNovo.id)).toEqual(planoNovo)
    expect(await adapter.planos.buscar(planoAntigo.id)).toEqual(planoAntigo)
    db.close()
  })
})

describe("AtividadeLivreRepositorio", () => {
  it("salva, busca, lista por período e remove", async () => {
    const adapter = createIdbAdapter(await openDb(nome()))
    await adapter.atividades.salvar(atividade("a", "2026-07-27"))
    await adapter.atividades.salvar(atividade("b", "2026-07-30"))
    await adapter.atividades.salvar({ ...atividade("c", "2026-07-28"), usuario_id: "outro" as UsuarioId })

    const semana = await adapter.atividades.listarPorPeriodo(uid, "2026-07-26" as ISODate, "2026-08-01" as ISODate)
    expect(semana.map((a) => a.id).sort()).toEqual(["a", "b"])

    await adapter.atividades.salvar({ ...atividade("a", "2026-07-27", "07:00"), editado_em: ts })
    expect((await adapter.atividades.buscar("a" as AtividadeLivreId))?.horario).toBe("07:00")

    await adapter.atividades.remover("a" as AtividadeLivreId)
    expect(await adapter.atividades.buscar("a" as AtividadeLivreId)).toBeNull()
  })

  it("recusa gravar atividade inválida (Outra sem nome)", async () => {
    const adapter = createIdbAdapter(await openDb(nome()))
    const invalida = { ...atividade("x", "2026-07-27"), atividade: { tipo: "Outra", nome: "" } } as unknown as AtividadeLivre
    await expect(adapter.atividades.salvar(invalida)).rejects.toThrow()
    expect(await adapter.atividades.buscar("x" as AtividadeLivreId)).toBeNull()
  })

  it("Usuário com Rotina de treino faz ida e volta", async () => {
    const adapter = createIdbAdapter(await openDb(nome()))
    const comRotina: Usuario = {
      ...usuario,
      rotina_treino: { treinos: [{ dia_da_semana: "Segunda", horario: "18:30", duracao_min: 55 }] },
    }
    await adapter.usuarios.salvar(comRotina)
    expect(await adapter.usuarios.buscar(uid)).toEqual(comRotina)
  })
})

// ADR-0032: rotina_informada é opcional no Usuário e no Plano, sem subir a versão.
// Quem já usa o app não ganha o campo, e nada do que está gravado é reescrito.
describe("banco anterior ao ADR-0032 aberto pelo app novo", () => {
  const STORES_DO_USUARIO = ["usuarios", "planos", "registros_aderencia", "registros_peso", "atividades_livres"]

  // Os objetos como estão no banco, sem passar pelo adapter nem pelo openDb do app.
  async function crus(nomeDb: string) {
    const db = await openDB(nomeDb)
    const stores = STORES_DO_USUARIO.filter((s) => db.objectStoreNames.contains(s))
    const conteudo = Object.fromEntries(await Promise.all(stores.map(async (s) => [s, await db.getAll(s)] as const)))
    db.close()
    return conteudo
  }

  // Abre como o app abre e lê tudo o que as telas leem.
  async function abrirELer(nomeDb: string) {
    const db = await openDb(nomeDb)
    const adapter = createIdbAdapter(db)
    const lidos = {
      usuario: await adapter.usuarios.buscar(uid),
      ativo: await adapter.planos.buscarAtivo(uid),
      planos: await adapter.planos.listarPorUsuario(uid),
      registro: await adapter.registros.buscarPorData(uid, registro.data),
    }
    expect(db.version).toBe(3)
    db.close()
    return lidos
  }

  it.each([1, 2, 3] as const)("banco v%i: objetos crus idênticos, na primeira e na segunda abertura", async (versao) => {
    const nomeDb = nome()
    await criarBancoAntigo(nomeDb, versao)
    const antigo = await openDB(nomeDb)
    await antigo.put("planos", { ...plano, id: "plano-0", vigencia: { status: "arquivado", inicio: "2026-03-02", fim: "2026-06-01" } })
    if (versao === 3) {
      await antigo.put("usuarios", {
        ...usuario, rotina_treino: { treinos: [{ dia_da_semana: "Segunda", horario: "18:30", duracao_min: 55 }] },
      })
      await antigo.put("atividades_livres", atividade("a", "2026-07-01"))
    }
    antigo.close()
    const antes = await crus(nomeDb)
    expect(antes.planos).toHaveLength(2)

    // A v3 traz stores que a v1 e a v2 não tinham: nascem vazios.
    const vazios = Object.fromEntries(STORES_DO_USUARIO.filter((s) => !(s in antes)).map((s) => [s, []]))
    const primeira = await abrirELer(nomeDb)
    expect(await crus(nomeDb)).toEqual({ ...vazios, ...antes })
    expect(JSON.stringify(await crus(nomeDb))).not.toContain("rotina_informada")

    expect(await abrirELer(nomeDb)).toEqual(primeira)
    expect(await crus(nomeDb)).toEqual({ ...vazios, ...antes })
    expect(primeira.usuario).toEqual(antes.usuarios[0])
    expect(primeira.ativo).toEqual(plano)
  })
})
