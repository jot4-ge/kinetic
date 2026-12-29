// O treino e o cardápio saem da mesma lista de dias da rotina (ADR-0029, ADR-0030)
// e têm de concordar nas 127 combinações. Atleta fictício.

import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaCalculo } from "./index"
import type { RotinaInformada } from "@/banco-opcoes"
import type { DiaDaSemana } from "@/types"

const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]
const COMBINACOES = Array.from({ length: 127 }, (_, i) => SEMANA.filter((_, d) => ((i + 1) >> d) & 1))

describe("o treino concorda com o cardápio — 127 combinações de dias", () => {
  const ATLETA: EntradaCalculo = {
    peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
  }
  const doPlano = (dias_treino: readonly DiaDaSemana[], extra: Partial<RotinaInformada> = {}) => {
    const plano = gerarPlano({
      ...ATLETA, rotina: { dias_treino, refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00", ...extra },
    })
    const comPreTreino = plano.perfis_refeicao.filter(p => p.refeicoes.some(r => r.id === "pre-treino")).flatMap(p => p.dias)
    return { treino: plano.sessoes_treino.map(s => s.dia_da_semana), preTreino: SEMANA.filter(d => comPreTreino.includes(d)) }
  }
  const noHorario = (hora: string) => Object.fromEntries(SEMANA.map(d => [d, hora]))

  it.each([4, 5] as const)("%i refeições: os dias do pré-treino são os dias de treino", refeicoes_por_dia => {
    for (const dias of COMBINACOES) {
      expect(doPlano(dias, { refeicoes_por_dia })).toEqual({ treino: dias, preTreino: dias })
      expect(doPlano(dias, { refeicoes_por_dia, horario_treino: noHorario("18:00") })).toEqual({ treino: dias, preTreino: dias })
    }
  }, 30_000)

  it("6 refeições: idem", () => {
    for (const dias of COMBINACOES) {
      expect(doPlano(dias, { refeicoes_por_dia: 6 })).toEqual({ treino: dias, preTreino: dias })
    }
  }, 30_000)

  // Com 3 refeições, ou com o treino logo depois de uma refeição, o pré-treino não
  // existe (ADR-0029). O que não pode é ele cair em dia sem treino.
  it("sem lugar para o pré-treino, nenhum dia o recebe, e o treino não muda", () => {
    for (const dias of COMBINACOES) {
      expect(doPlano(dias, { refeicoes_por_dia: 3 })).toEqual({ treino: dias, preTreino: [] })
      expect(doPlano(dias, { horario_treino: noHorario("14:00") })).toEqual({ treino: dias, preTreino: [] })
    }
  }, 30_000)
})
