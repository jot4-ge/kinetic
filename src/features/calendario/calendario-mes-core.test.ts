import { describe, it, expect } from "vitest"
import { aderenciaDaSemana, barrasDoDia, contarDiasDoMes, mesDaBusca } from "./calendario-mes-core"
import { gerarGradeMes } from "./calendario-core"
import type { DiaDaSemana, Exercicio, ISODate, ISOTimestamp, Plano, PlanoId, Refeicao, RegistroDeAderencia, RegistroId, UsuarioId } from "@/types"

const d = (s: string) => s as ISODate
const U = "usuario-local" as UsuarioId
const TODOS: readonly DiaDaSemana[] = ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"]
const REFEICOES: Refeicao[] = ["a", "b", "c"].map((id) => ({
  id, nome: id, horario: "12:00",
  opcoes: [{ id: `${id}-op`, descricao: "o", macros: { kcal: 500, proteina_g: 30, carboidrato_g: 40, gordura_g: 10 } }],
}))

const PLANO = {
  id: "p" as PlanoId, usuario_id: U, autor_id: U, objetivo: "Bulk",
  vigencia: { status: "ativo", inicio: d("2026-12-03") },
  meta_calorica_diaria: 2500, meta_proteina_diaria_g: 1, meta_carboidrato_diaria_g: 1, meta_gordura_diaria_g: 1, meta_agua_diaria_ml: 2000,
  perfis_refeicao: [{ dias: TODOS, refeicoes: REFEICOES }], sessoes_treino: [], checklist_template: [],
  criado_em: "2026-12-03T10:00:00.000Z" as ISOTimestamp,
} as Plano

function reg(data: string, seguidas: number): RegistroDeAderencia {
  return {
    id: `r-${data}` as RegistroId, usuario_id: U, plano_id: "p" as PlanoId, data: d(data), editado_em: null,
    registros_refeicao: REFEICOES.slice(0, seguidas).map((r) => ({ refeicao_id: r.id, status: "Seguiu", opcao_seguida_id: `${r.id}-op` })),
    agua_consumida_ml: null, treino_realizado: null, jj_realizado: null, checklist: {}, registros_exercicio: [],
  }
}

const HOJE = d("2026-12-11")

describe("contarDiasDoMes", () => {
  it("completos = nível 3; parciais = 1 e 2; faltas = nível 0 e dias passados sem Registro; hoje não conta", () => {
    // Jornada desde 3 dez; passados até 10 dez = 8 dias com Plano.
    const registros = [reg("2026-12-03", 3), reg("2026-12-04", 3), reg("2026-12-05", 2), reg("2026-12-06", 1), reg("2026-12-07", 0), reg("2026-12-11", 3)]
    expect(contarDiasDoMes(2026, 12, HOJE, registros, [PLANO])).toEqual({ completos: 2, parciais: 2, faltas: 4 })
  })

  it("antes da jornada não há falta; mês futuro é todo zero", () => {
    expect(contarDiasDoMes(2026, 11, HOJE, [], [PLANO])).toEqual({ completos: 0, parciais: 0, faltas: 0 })
    expect(contarDiasDoMes(2027, 1, HOJE, [], [PLANO])).toEqual({ completos: 0, parciais: 0, faltas: 0 })
  })
})

describe("aderenciaDaSemana", () => {
  it("média só dos dias com Registro, até hoje", () => {
    const semana = gerarGradeMes(2026, 12)[1] // 6–12 dez
    const registros = [reg("2026-12-07", 3), reg("2026-12-08", 2), reg("2026-12-12", 0)]
    // (100 + 66,7) / 2 = 83; o dia 12 é futuro.
    expect(aderenciaDaSemana(semana, HOJE, registros, [PLANO])).toBe(83)
    expect(aderenciaDaSemana(gerarGradeMes(2026, 12)[3], HOJE, registros, [PLANO])).toBeNull()
  })
})

describe("mesDaBusca", () => {
  it("AAAA-MM válido vira { ano, mes }; o resto, null", () => {
    expect(mesDaBusca("2026-11")).toEqual({ ano: 2026, mes: 11 })
    for (const x of [null, "", "2026-13", "11-2026", "2026-1"]) expect(mesDaBusca(x)).toBeNull()
  })
})

describe("barrasDoDia", () => {
  // Sexta (11/12) com sessão de supino (Peito); sábado sem sessão.
  const SUPINO = { id: "supino", nome: "Supino", grupos_musculares: ["Peito"], series: 4, repeticao: { tipo: "Fixo", valor: 10 } } as unknown as Exercicio
  const COM_TREINO = {
    ...PLANO,
    sessoes_treino: [{ id: "s", dia_da_semana: "Sexta", slots: [{ id: "sl", ordem: 1, opcoes: [{ id: "o", exercicio_id: "supino" }] }], tem_jj: false }],
  } as unknown as Plano
  const fontes = {
    hoje: HOJE,
    planos: [COM_TREINO],
    exercicios: new Map([["supino", SUPINO]]),
    rotina: { treinos: [{ dia_da_semana: "Sexta" as const, horario: "18:30", duracao_min: 60 }] },
  }

  it("hoje parcial: refeições, treino com o grupo e o horário, água em litros", () => {
    const r = { ...reg("2026-12-11", 2), agua_consumida_ml: 1800 }
    expect(barrasDoDia(HOJE, r, fontes)).toEqual([
      { pilar: "refeicoes", rotulo: "Refeições", valor: "2 de 3 · em andamento", fracao: 2 / 3 },
      { pilar: "treino", rotulo: "Treino · Peito", valor: "18:30 · pendente", fracao: 0 },
      { pilar: "agua", rotulo: "Água", valor: "1,8 de 2 L · em andamento", fracao: 0.9 },
    ])
  })

  it("passado: cumprido, feito, parcial; descanso sem barra", () => {
    const sexta = { ...reg("2026-12-04", 3), treino_realizado: true, agua_consumida_ml: 1000 }
    expect(barrasDoDia(d("2026-12-04"), sexta, fontes).map((b) => b.valor)).toEqual([
      "3 de 3 · cumprido",
      "feito",
      "1 de 2 L · parcial",
    ])
    const sabado = barrasDoDia(d("2026-12-05"), reg("2026-12-05", 0), fontes)
    expect(sabado[0].valor).toBe("0 de 3 · não feito")
    expect(sabado[1]).toEqual({ pilar: "treino", rotulo: "Descanso", valor: "sem treino", fracao: null })
  })

  it("sessão sem exercícios: sem barra e sem 'não feito', hoje e no passado", () => {
    const vazio = { ...COM_TREINO, sessoes_treino: [{ ...COM_TREINO.sessoes_treino[0], slots: [] }] } as Plano
    const barra = { pilar: "treino", rotulo: "Treino", valor: "sem exercícios", fracao: null }
    expect(barrasDoDia(d("2026-12-04"), reg("2026-12-04", 3), { ...fontes, planos: [vazio] })[1]).toEqual(barra)
    expect(barrasDoDia(HOJE, null, { ...fontes, planos: [vazio] })[1]).toEqual(barra)
  })

  it("passado sem Registro, antes do Plano ou de Plano desconhecido: nenhuma barra; hoje sem Registro: tudo pendente", () => {
    expect(barrasDoDia(d("2026-12-04"), null, fontes)).toEqual([])
    expect(barrasDoDia(d("2026-11-20"), null, fontes)).toEqual([])
    expect(barrasDoDia(d("2026-12-04"), { ...reg("2026-12-04", 3), plano_id: "outro" as PlanoId }, fontes)).toEqual([])
    expect(barrasDoDia(HOJE, null, fontes).map((b) => b.valor)).toEqual(["0 de 3 · pendente", "18:30 · pendente", "0 de 2 L · pendente"])
  })
})
