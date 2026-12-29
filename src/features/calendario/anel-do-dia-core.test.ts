import { describe, it, expect } from "vitest"
import { anelDoDia, temTreinoPlanejado } from "./anel-do-dia-core"
import type { ExercicioId, ISODate, ISOTimestamp, Plano, PlanoId, RegistroDeAderencia, RegistroId, UsuarioId } from "@/types"

const d = (s: string) => s as ISODate
const U = "u" as UsuarioId
const PLANO = {
  id: "p" as PlanoId, usuario_id: U, autor_id: U, objetivo: "Bulk",
  vigencia: { status: "ativo", inicio: d("2026-12-01") },
  meta_calorica_diaria: 1, meta_proteina_diaria_g: 1, meta_carboidrato_diaria_g: 1, meta_gordura_diaria_g: 1, meta_agua_diaria_ml: 2000,
  perfis_refeicao: [{ dias: ["Segunda", "Terca"], refeicoes: [{ id: "a", nome: "a", horario: "12:00", opcoes: [{ id: "a-op", descricao: "o", macros: { kcal: 1, proteina_g: 1, carboidrato_g: 1, gordura_g: 1 } }] }] }],
  sessoes_treino: [{ id: "s", dia_da_semana: "Segunda", slots: [{ id: "sl", ordem: 1, opcoes: [{ id: "o", exercicio_id: "supino" as ExercicioId }] }], tem_jj: false }],
  checklist_template: [], criado_em: "2026-12-01T10:00:00.000Z" as ISOTimestamp,
} as Plano

const reg = (data: string, extra: Partial<RegistroDeAderencia>): RegistroDeAderencia => ({
  id: `r-${data}` as RegistroId, usuario_id: U, plano_id: "p" as PlanoId, data: d(data), editado_em: null,
  registros_refeicao: [], agua_consumida_ml: null, treino_realizado: null, jj_realizado: null, checklist: {}, registros_exercicio: [], ...extra,
})

describe("anelDoDia", () => {
  it("segunda com treino feito, refeição seguida e água acima da meta (limitada a 1)", () => {
    const r = reg("2026-12-07", { treino_realizado: true, agua_consumida_ml: 3000, registros_refeicao: [{ refeicao_id: "a", status: "Seguiu", opcao_seguida_id: "a-op" }] })
    expect(anelDoDia(d("2026-12-07"), r, [PLANO], d("2026-12-11"))).toEqual({
      data: "2026-12-07", hoje: false, temPlano: true, temRegistro: true, refeicoes: 1, treino: true, semExercicios: false, agua: 1,
    })
  })

  it("sem Registro: refeições 0 e treino não feito; dia sem refeição prevista e sem sessão: null", () => {
    expect(anelDoDia(d("2026-12-07"), null, [PLANO], d("2026-12-07"))).toMatchObject({ hoje: true, refeicoes: 0, treino: false, agua: 0 })
    expect(anelDoDia(d("2026-12-09"), null, [PLANO], d("2026-12-11"))).toMatchObject({ refeicoes: null, treino: null })
  })

  it("Sessão sem exercícios não é treino planejado: sem arco, mesmo com o treino marcado; não é descanso", () => {
    const vazio = { ...PLANO, sessoes_treino: [{ ...PLANO.sessoes_treino[0], slots: [] }] } as Plano
    const segunda = d("2026-12-07")
    expect(temTreinoPlanejado(segunda, null, [PLANO])).toBe(true)
    expect(temTreinoPlanejado(segunda, null, [vazio])).toBe(false)
    expect(anelDoDia(segunda, null, [vazio], segunda)).toMatchObject({ refeicoes: 0, treino: null, semExercicios: true })
    expect(anelDoDia(segunda, reg("2026-12-07", { treino_realizado: true }), [vazio], segunda).treino).toBeNull()
    expect(anelDoDia(d("2026-12-08"), null, [vazio], segunda)).toMatchObject({ treino: null, semExercicios: false })
  })

  it("antes do Plano: sem Plano, sem arcos", () => {
    expect(anelDoDia(d("2026-11-30"), null, [PLANO], d("2026-12-11"))).toMatchObject({ temPlano: false, refeicoes: null, treino: null, agua: null })
  })
})
