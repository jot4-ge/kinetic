import { describe, it, expect } from "vitest"
import { gerarPlano } from "@/motor-geracao"
import type { RotinaDesejada, RotinaInformada } from "@/types"
import { compararRotinas, temVigiliaMinima, treinosForaDoPeriodo, type MotivoDaDiferenca } from "./rotina-informada"

const BASE: RotinaDesejada = { dias_treino: ["Segunda", "Quarta", "Sexta"], refeicoes_por_dia: 5, acordar: "07:00", dormir: "23:00" }
const CHEIA: RotinaDesejada = {
  ...BASE,
  horarios: { almoco: "13:00", jantar: "20:00" },
  refeicoes_livres: [{ dia: "Sabado", refeicao: "jantar" }],
  restricoes: ["lactose", "ovo"],
  suplementos: { whey: false, creatina: true },
  treino: { tempo_min: 45, experiencia: "iniciante", local: "casa-halteres" },
}

describe("compararRotinas", () => {
  it("sem rotina desejada: nada a oferecer, com ou sem instantâneo no Plano", () => {
    expect(compararRotinas(undefined, undefined)).toEqual([])
    expect(compararRotinas(undefined, BASE)).toEqual([])
  })

  it("Plano sem instantâneo: um motivo só", () => {
    expect(compararRotinas(CHEIA, undefined)).toEqual(["plano-sem-rotina"])
  })

  it.each<[MotivoDaDiferenca, Partial<RotinaDesejada>]>([
    ["dias", { dias_treino: ["Segunda", "Quarta"] }],
    ["tempo", { treino: { tempo_min: 60, experiencia: "iniciante", local: "casa-halteres" } }],
    ["nivel", { treino: { tempo_min: 45, experiencia: "intermediario", local: "casa-halteres" } }],
    ["local", { treino: { tempo_min: 45, experiencia: "iniciante", local: "academia" } }],
    ["refeicoes", { refeicoes_por_dia: 4 }],
    ["refeicao-livre", { refeicoes_livres: [] }],
    ["refeicao-livre", { refeicoes_livres: [{ dia: "Sabado" }] }],
    ["refeicao-livre", { refeicoes_livres: [{ dia: "Domingo", refeicao: "jantar" }] }],
    ["horarios", { acordar: "06:30" }],
    ["horarios", { dormir: "22:30" }],
    ["horarios", { horarios: { almoco: "13:00" } }],
    ["horarios", { horarios: { almoco: "13:00", jantar: "20:15" } }],
    ["suplementos", { suplementos: { whey: true, creatina: true } }],
    ["suplementos", { suplementos: undefined }],
    ["restricoes", { restricoes: ["lactose"] }],
    ["restricoes", { restricoes: undefined }],
  ])("%s: muda só esse motivo", (motivo, troca) => {
    expect(compararRotinas({ ...CHEIA, ...troca }, CHEIA)).toEqual([motivo])
  })

  it("vários motivos saem sempre na mesma ordem", () => {
    const nova: RotinaDesejada = { ...BASE, dias_treino: ["Terca"], restricoes: ["ovo"], treino: { tempo_min: 30, experiencia: "intermediario", local: "academia" } }
    expect(compararRotinas(nova, BASE)).toEqual(["dias", "tempo", "restricoes"])
  })

  it("o horário do treino, que só o instantâneo tem, não conta", () => {
    expect(compararRotinas(BASE, { ...BASE, horario_treino: { Segunda: "18:30" } })).toEqual([])
  })
})

// As duas conferências dizem o mesmo que o Motor: onde ele recusa, elas acusam.
describe("conferências antes de gerar", () => {
  const PESSOA = { peso_kg: 70, altura_cm: 175, idade: 28, sexo: "F", fator_atividade: "Sedentario", objetivo: "Manutencao" } as const
  const recusa = (rotina: RotinaInformada) => {
    try { gerarPlano({ ...PESSOA, rotina }); return false } catch { return true }
  }

  it.each([
    ["07:00", "23:00", "05:00"], ["07:00", "23:00", "06:59"], ["07:00", "23:00", "07:00"], ["07:00", "23:00", "22:59"],
    ["07:00", "23:00", "23:00"], ["10:00", "01:00", "00:30"], ["10:00", "01:00", "01:00"], ["10:00", "01:00", "09:00"],
  ])("acordar %s, dormir %s, treino %s", (acordar, dormir, horario) => {
    const rotina: RotinaDesejada = { ...BASE, acordar, dormir }
    const agenda = { treinos: [{ dia_da_semana: "Segunda", horario, duracao_min: 60 }] } as const
    expect(treinosForaDoPeriodo(rotina, agenda).length > 0).toBe(recusa({ ...rotina, horario_treino: { Segunda: horario } }))
  })

  it("treino em dia que não é da rotina não conta", () => {
    expect(treinosForaDoPeriodo(BASE, { treinos: [{ dia_da_semana: "Domingo", horario: "05:00", duracao_min: 60 }] })).toEqual([])
    expect(treinosForaDoPeriodo(BASE, undefined)).toEqual([])
  })

  it.each([["07:00", "19:00"], ["07:00", "18:59"], ["12:00", "00:00"], ["12:01", "00:00"], ["07:00", "07:00"]])(
    "período de %s a %s", (acordar, dormir) => {
      expect(temVigiliaMinima({ acordar, dormir })).toBe(!recusa({ ...BASE, acordar, dormir }))
    })
})

// Formas diferentes da mesma rotina, misturadas com rotinas diferentes: em todos os
// pares, "nada mudou" tem de querer dizer "o mesmo Plano".
describe("rotinas consideradas iguais geram o mesmo Plano", () => {
  const FORMAS: Partial<RotinaInformada>[] = [
    {},
    { dias_treino: ["Sexta", "Segunda", "Quarta"] },
    { treino: { tempo_min: 60, experiencia: "intermediario", local: "academia" } },
    { suplementos: { whey: true, creatina: true } },
    { suplementos: { whey: false, creatina: false } },
    { suplementos: { whey: true, creatina: false } },
    { restricoes: [] },
    { refeicoes_livres: [] },
    { horarios: {} },
    { restricoes: ["ovo", "lactose"] },
    { restricoes: ["lactose", "ovo"] },
    { restricoes: ["lactose", "ovo", "lactose"] },
    { refeicoes_livres: [{ dia: "Sabado" }] },
    { refeicoes_livres: [{ dia: "Sabado", refeicao: "almoco" }] },
    { refeicoes_livres: [{ dia: "Sabado", refeicao: "jantar" }] },
    { horarios: { almoco: "13:00", jantar: "20:00" } },
    { horarios: { jantar: "20:00", almoco: "13:00" } },
    { dias_treino: ["Segunda", "Quarta"] },
    { treino: { tempo_min: 45, experiencia: "intermediario", local: "academia" } },
  ]

  it.each([
    ["Cutting", 84, "ModeramenteAtivo"], ["Manutencao", 62, "Sedentario"], ["Bulk", 76, "MuitoAtivo"],
  ] as const)("%s, %i kg", (objetivo, peso_kg, fator_atividade) => {
    const casos = FORMAS.map(forma => {
      const rotina: RotinaInformada = { ...BASE, ...forma }
      return { rotina, plano: JSON.stringify(gerarPlano({ peso_kg, altura_cm: 175, idade: 28, sexo: "F", fator_atividade, objetivo, rotina })) }
    })
    let iguais = 0
    for (const a of casos) {
      for (const b of casos) {
        if (a === b || compararRotinas(a.rotina as RotinaDesejada, b.rotina).length > 0) continue
        iguais++
        expect(a.plano, JSON.stringify([a.rotina, b.rotina])).toBe(b.plano)
      }
    }
    // 7 formas da rotina base, 3 de restrições, 2 de Refeição Livre e 2 de horários.
    expect(iguais).toBe(7 * 6 + 3 * 2 + 2 + 2)
  })
})
