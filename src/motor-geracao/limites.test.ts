import { describe, it, expect } from "vitest"
import { calcularNutricao, gerarPlano, gerarPlanoComAvisos } from "./index"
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
