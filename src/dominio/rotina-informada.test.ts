import { describe, it, expect } from "vitest"
import { gerarPlano } from "@/motor-geracao"
import type { RotinaDesejada, RotinaInformada } from "@/types"
import { compararRotinas, type MotivoDaDiferenca } from "./rotina-informada"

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
