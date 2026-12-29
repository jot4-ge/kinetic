// CamadaDePersistencia em memória — usada SÓ pelo harness de verificação visual.
//
// Isolamento (a lição registrada em docs/ideias.md, "Modo dados de demonstração"):
// este adapter não importa `openDb`, não abre IndexedDB e não toca localStorage.
// Os dados vivem em arrays dentro da aba, e morrem com ela. Não existe caminho
// pelo qual uma fixture daqui alcance o banco real do navegador — não é uma
// convenção de ids que segura isso, é a ausência do próprio banco.
//
// Implementa a mesma interface que o IdbAdapter (ADR-0007), então as telas não
// sabem que estão sendo servidas por ele.

import type { CamadaDePersistencia } from "@/persistencia"
import type {
  Usuario, Plano, PlanoAtivo, Exercicio, RegistroDeAderencia, RegistroDePeso, AtividadeLivre,
  UsuarioId, PlanoId, ExercicioId, RegistroId, AtividadeLivreId, ISODate,
} from "@/types"
import { conferirRotinaInformada, parseAtividadeLivre } from "@/types"

export interface DadosSemente {
  readonly usuario: Usuario
  readonly planos: readonly Plano[]
  readonly registros: readonly RegistroDeAderencia[]
  readonly exercicios?: readonly Exercicio[]
  readonly pesos?: readonly RegistroDePeso[]
  readonly atividades?: readonly AtividadeLivre[]
}

export function criarAdapterMemoria(semente: DadosSemente): CamadaDePersistencia {
  const usuarios = new Map<string, Usuario>([[semente.usuario.id, semente.usuario]])
  const planos = new Map<string, Plano>(semente.planos.map((p) => [p.id, p]))
  const exercicios = new Map<string, Exercicio>(
    (semente.exercicios ?? []).map((e) => [e.id, e]),
  )
  const registros = new Map<string, RegistroDeAderencia>(
    semente.registros.map((r) => [r.id, r]),
  )
  const pesos = new Map<string, RegistroDePeso>(
    (semente.pesos ?? []).map((p) => [p.id, p]),
  )
  const atividades = new Map<string, AtividadeLivre>(
    (semente.atividades ?? []).map((a) => [a.id, a]),
  )

  return {
    usuarios: {
      // Mesma recusa do IdbAdapter: Rotina informada inválida não é gravada.
      async salvar(usuario) { conferirRotinaInformada(usuario); usuarios.set(usuario.id, usuario) },
      async buscar(id: UsuarioId) { return usuarios.get(id) ?? null },
    },

    planos: {
      async salvar(plano) { conferirRotinaInformada(plano); planos.set(plano.id, plano) },
      async buscar(id: PlanoId) { return planos.get(id) ?? null },
      async listarPorUsuario(usuarioId: UsuarioId) {
        return [...planos.values()].filter((p) => p.usuario_id === usuarioId)
      },
      async buscarAtivo(usuarioId: UsuarioId) {
        const ativo = [...planos.values()].find(
          (p) => p.usuario_id === usuarioId && p.vigencia.status === "ativo",
        )
        return (ativo as PlanoAtivo | undefined) ?? null
      },
      async arquivarEAtivar(novo: PlanoAtivo, dataArquivamento: ISODate) {
        conferirRotinaInformada(novo)
        for (const [id, p] of planos) {
          if (p.usuario_id === novo.usuario_id && p.vigencia.status === "ativo") {
            planos.set(id, {
              ...p,
              vigencia: { status: "arquivado", inicio: p.vigencia.inicio, fim: dataArquivamento },
            })
          }
        }
        planos.set(novo.id, novo)
      },
    },

    exercicios: {
      async salvar(exercicio) { exercicios.set(exercicio.id, exercicio) },
      async salvarLote(lote) { for (const e of lote) exercicios.set(e.id, e) },
      async buscar(id: ExercicioId) { return exercicios.get(id) ?? null },
      async listarTodos() { return [...exercicios.values()] },
    },

    registros: {
      async salvar(registro) { registros.set(registro.id, registro) },
      async buscar(id: RegistroId) { return registros.get(id) ?? null },
      async buscarPorData(usuarioId: UsuarioId, data: ISODate) {
        return [...registros.values()].find(
          (r) => r.usuario_id === usuarioId && r.data === data,
        ) ?? null
      },
      async listarPorPeriodo(usuarioId: UsuarioId, de: ISODate, ate: ISODate) {
        return [...registros.values()].filter(
          (r) => r.usuario_id === usuarioId && r.data >= de && r.data <= ate,
        )
      },
      async listarPorPlano(planoId: PlanoId) {
        return [...registros.values()].filter((r) => r.plano_id === planoId)
      },
    },

    pesos: {
      // Mesma garantia estrutural do IdbAdapter (ADR-0018): upsert-por-data
      // aqui dentro, reaproveitando id/criado_em do registro existente.
      async salvar(registro: RegistroDePeso) {
        const existente = [...pesos.values()].find(
          (p) => p.usuario_id === registro.usuario_id && p.data === registro.data,
        )
        if (existente) {
          pesos.set(existente.id, {
            ...existente,
            peso_kg: registro.peso_kg,
            editado_em: registro.editado_em,
          })
        } else {
          pesos.set(registro.id, registro)
        }
      },
      async buscarPorData(usuarioId: UsuarioId, data: ISODate) {
        return [...pesos.values()].find(
          (p) => p.usuario_id === usuarioId && p.data === data,
        ) ?? null
      },
      async listarPorPeriodo(usuarioId: UsuarioId, de: ISODate, ate: ISODate) {
        return [...pesos.values()].filter(
          (p) => p.usuario_id === usuarioId && p.data >= de && p.data <= ate,
        )
      },
      async buscarMaisRecente(usuarioId: UsuarioId) {
        const doUsuario = [...pesos.values()]
          .filter((p) => p.usuario_id === usuarioId)
          .sort((a, b) => a.data.localeCompare(b.data))
        return doUsuario.length === 0 ? null : doUsuario[doUsuario.length - 1]
      },
    },

    atividades: {
      // Mesma validação do IdbAdapter: o que a tela grava passa pelo schema.
      async salvar(atividade) { atividades.set(atividade.id, parseAtividadeLivre(atividade)) },
      async buscar(id: AtividadeLivreId) { return atividades.get(id) ?? null },
      async remover(id: AtividadeLivreId) { atividades.delete(id) },
      async listarPorPeriodo(usuarioId: UsuarioId, de: ISODate, ate: ISODate) {
        return [...atividades.values()].filter(
          (a) => a.usuario_id === usuarioId && a.data >= de && a.data <= ate,
        )
      },
    },

    // ADR-0026: o mesmo contrato do IdbAdapter. Em memória não há falha no
    // meio (sem E/S): esvazia e preenche os Maps de uma vez.
    backup: {
      async lerTudo(usuarioId: UsuarioId) {
        const doUsuario = <T extends { usuario_id: string }>(m: Map<string, T>) => [...m.values()].filter((x) => x.usuario_id === usuarioId)
        return {
          usuario: usuarios.get(usuarioId) ?? null,
          planos: doUsuario(planos),
          registros: doUsuario(registros),
          pesos: doUsuario(pesos),
          atividades: doUsuario(atividades),
        }
      },
      async substituirTudo(conteudo) {
        for (const m of [usuarios, planos, registros, pesos, atividades] as Map<string, unknown>[]) m.clear()
        usuarios.set(conteudo.usuario.id, conteudo.usuario)
        for (const p of conteudo.planos) planos.set(p.id, p)
        for (const r of conteudo.registros) registros.set(r.id, r)
        for (const p of conteudo.pesos) pesos.set(p.id, p)
        for (const a of conteudo.atividades) atividades.set(a.id, a)
      },
    },
  }
}
