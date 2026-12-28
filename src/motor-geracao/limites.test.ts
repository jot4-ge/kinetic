import { describe, it, expect } from "vitest"
import { PISO_KCAL, calcularNutricao, gerarPlano, gerarPlanoComAvisos } from "./index"
import type { EntradaCalculo } from "./index"
import type { ObjetivoDePlano } from "@/types"

// Atletas fictícios.
const ATLETA: EntradaCalculo = {
  peso_kg: 65, altura_cm: 172, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Cutting",
}
const tipos = (e: EntradaCalculo) => gerarPlanoComAvisos(e).avisos.map(a => a.tipo)

describe("menores de 18 anos (ADR-0029)", () => {
  it.each([14, 15, 16, 17])("%i anos em Cutting: o Plano inteiro é o de Manutenção, com aviso", idade => {
    const { plano, avisos } = gerarPlanoComAvisos({ ...ATLETA, idade })
    expect(plano).toEqual(gerarPlano({ ...ATLETA, idade, objetivo: "Manutencao" }))
    expect(plano.objetivo).toBe("Manutencao")
    expect(avisos.map(a => a.tipo)).toEqual(["objetivo-ajustado"])
    expect(avisos[0].texto).toBe(
      "O app não gera Cutting para menores de 18 anos. Seu plano usa o objetivo Manutenção, sem déficit " +
      "de calorias. Para outro objetivo, procure acompanhamento profissional.",
    )
    expect(JSON.stringify(plano)).not.toContain(avisos[0].texto)
  })

  it("aos 18, Cutting é Cutting, sem aviso", () => {
    const { plano, avisos } = gerarPlanoComAvisos({ ...ATLETA, idade: 18 })
    expect(plano.objetivo).toBe("Cutting")
    expect(avisos).toEqual([])
  })

  it.each(["Manutencao", "Bulk", "Recomposicao"] as ObjetivoDePlano[])("%s não muda para menores", objetivo => {
    expect(gerarPlano({ ...ATLETA, idade: 15, objetivo }).objetivo).toBe(objetivo)
    expect(tipos({ ...ATLETA, idade: 15, objetivo })).toEqual([])
  })

  it("com Rotina informada, o aviso sai junto dos outros", () => {
    const { avisos } = gerarPlanoComAvisos({
      ...ATLETA, idade: 16,
      rotina: { dias_treino: [], refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00", restricoes: ["gluten"] },
    })
    expect(avisos.map(a => a.tipo)).toEqual(["objetivo-ajustado", "restricoes-ativas"])
  })

  it("idade abaixo de 14, ou que não é número, é erro", () => {
    for (const idade of [13, 0, -1, NaN]) {
      expect(() => calcularNutricao({ ...ATLETA, idade })).toThrow("Idade abaixo do mínimo")
      expect(() => gerarPlano({ ...ATLETA, idade })).toThrow("Idade abaixo do mínimo")
    }
    expect(() => gerarPlano({ ...ATLETA, idade: 14 })).not.toThrow()
  })
})

describe("piso de kcal (ADR-0029)", () => {
  // Gasto estimado de 1.427 kcal; o Cutting daria 1.170.
  const PEQUENA: EntradaCalculo = {
    peso_kg: 55, altura_cm: 160, idade: 40, sexo: "F", fator_atividade: "Sedentario", objetivo: "Cutting",
  }
  // Gasto estimado de 1.434 kcal, abaixo do piso.
  const PEQUENO: EntradaCalculo = { ...PEQUENA, idade: 72, sexo: "M", peso_kg: 55, altura_cm: 160 }

  it("valores provisórios, por sexo", () => expect(PISO_KCAL).toEqual({ F: 1200, M: 1500 }))

  it("meta abaixo do piso sobe para ele, os macros acompanham e o Plano só guarda a efetiva", () => {
    const { plano, avisos } = gerarPlanoComAvisos(PEQUENA)
    expect(plano).toMatchObject({ objetivo: "Cutting", meta_calorica_diaria: 1200 })
    const { macros } = calcularNutricao(PEQUENA)
    expect(Math.abs(macros.kcal - 1200)).toBeLessThanOrEqual(10)
    expect(plano.meta_carboidrato_diaria_g).toBe(macros.carboidrato_g)
    expect(avisos.map(a => a.texto)).toEqual([
      "Sua meta foi ajustada ao mínimo do app (1.200 kcal); para um déficit maior, procure acompanhamento profissional.",
    ])
    expect(Object.keys(plano).sort()).toEqual(Object.keys(gerarPlano(ATLETA)).sort())
  })

  it("quando o piso não deixa déficit, o aviso não fala em déficit maior", () => {
    for (const objetivo of ["Cutting", "Manutencao", "Recomposicao"] as ObjetivoDePlano[]) {
      const { plano, avisos } = gerarPlanoComAvisos({ ...PEQUENO, objetivo })
      expect(plano).toMatchObject({ objetivo, meta_calorica_diaria: 1500 })
      expect(avisos.map(a => a.texto)).toEqual([
        "Sua meta foi ajustada ao mínimo do app (1.500 kcal); para uma meta menor, procure acompanhamento profissional.",
      ])
    }
  })

  it("menor em Cutting com manutenção abaixo do piso: os dois ajustes e os dois avisos", () => {
    const menor: EntradaCalculo = { ...PEQUENO, idade: 14, peso_kg: 40, altura_cm: 140 }
    expect(gerarPlano(menor)).toMatchObject({ objetivo: "Manutencao", meta_calorica_diaria: 1500 })
    expect(tipos(menor)).toEqual(["objetivo-ajustado", "meta-no-piso"])
  })

  it("na grade, nenhuma meta fica abaixo do piso, e acima dele nada muda", () => {
    let subiram = 0
    for (const peso_kg of [40, 55, 70, 90]) for (const altura_cm of [145, 160, 180]) for (const idade of [14, 17, 18, 40, 70])
      for (const sexo of ["F", "M"] as const) for (const fator_atividade of ["Sedentario", "ModeramenteAtivo"] as const)
        for (const objetivo of ["Cutting", "Manutencao", "Bulk", "Recomposicao"] as ObjetivoDePlano[]) {
          const n = calcularNutricao({ peso_kg, altura_cm, idade, sexo, fator_atividade, objetivo })
          const ajuste = { Cutting: 0.82, Manutencao: 1, Bulk: 1.12, Recomposicao: 1 }[n.objetivo]
          const calculada = n.tdee_kcal * ajuste
          expect(n.no_piso).toBe(Math.round(calculada) < PISO_KCAL[sexo])
          if (n.no_piso) { subiram++; expect(n.kcal_meta).toBe(PISO_KCAL[sexo]) }
          else expect(n.kcal_meta).toBeCloseTo(calculada, 6)
        }
    expect(subiram).toBeGreaterThan(0)
  })

  it("meta que arredonda para o piso não conta como abaixo dele", () => {
    // Homem, 1.499,6 kcal de gasto: o Plano já grava 1.500.
    const e: EntradaCalculo = { ...PEQUENO, objetivo: "Manutencao", idade: 30, altura_cm: 160, peso_kg: (1499.6 / 1.2 - 5 - 1000 + 150) / 10 }
    const n = calcularNutricao(e)
    expect(n.kcal_meta).toBeCloseTo(1499.6, 6)
    expect(n.no_piso).toBe(false)
  })
})
