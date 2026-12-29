// Quem treina logo ao acordar não tem pré-treino (ADR-0029): o cardápio desse dia
// é o de um dia sem treino, e a conta do dia segue a regra do Motor.

import { describe, it, expect } from "vitest"
import { gerarPlanoComAvisos } from "./index"
import { desvioDoDia } from "./escala-porcao"
import type { RestricaoAlimentar } from "@/types"

// Atleta fictício.
const ATLETA = {
  peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
} as const
const RESTRICOES: readonly (readonly Exclude<RestricaoAlimentar, "suplemento">[])[] = [[], ["lactose", "gluten"], ["carne"]]

describe("treino logo ao acordar", () => {
  it.each([3, 4, 5, 6] as const)("%i refeições, com e sem restrições", n => {
    for (const restricoes of RESTRICOES) for (const treino of ["05:30", "06:00", "06:10"]) {
      const { plano, avisos } = gerarPlanoComAvisos({
        ...ATLETA,
        rotina: {
          dias_treino: ["Segunda"], refeicoes_por_dia: n, acordar: "05:30", dormir: "22:00",
          horario_treino: { Segunda: treino }, restricoes,
        },
      })
      const caso = `${restricoes} ${treino}`
      const doDia = (dia: "Segunda" | "Terca") => plano.perfis_refeicao.find(p => p.dias.includes(dia))!.refeicoes
      expect(doDia("Segunda"), caso).toEqual(doDia("Terca"))
      expect(doDia("Segunda").some(r => r.id === "lanche"), caso).toBe(n > 3)

      // Dentro de ±3% da meta, ou com o aviso de sempre para esse dia.
      const avisado = avisos.some(a => a.tipo === "meta-nao-cabe" && a.dias.includes("Segunda"))
      expect(desvioDoDia(doDia("Segunda"), plano.meta_calorica_diaria).fora_da_tolerancia, caso).toBe(avisado)
    }
  }, 30_000)
})
