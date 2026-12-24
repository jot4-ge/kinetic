import { describe, it, expect } from "vitest"
import { PERFIS_REFEICAO_PADRAO } from "./refeicoes"
import { RESTRICOES_ALIMENTARES, opcaoDeRefeicaoSchema, perfilDeRefeicaoSchema } from "@/types"
import type { OpcaoDeRefeicao, RestricaoAlimentar } from "@/types"
import { gerarPlano } from "@/motor-geracao"

const opcoes: readonly OpcaoDeRefeicao[] = PERFIS_REFEICAO_PADRAO.flatMap(p =>
  p.refeicoes.flatMap(r => r.opcoes),
)

describe("Banco de Opções — refeições", () => {
  it("todo perfil do Banco passa no schema", () => {
    for (const perfil of PERFIS_REFEICAO_PADRAO) {
      expect(perfilDeRefeicaoSchema.safeParse(perfil).success).toBe(true)
    }
  })

  it("kcal declarada = 4P + 4C + 9G em toda opção (mesma conta da meta)", () => {
    for (const o of opcoes) {
      const { kcal, proteina_g, carboidrato_g, gordura_g } = o.macros
      expect(kcal, o.id).toBe(4 * proteina_g + 4 * carboidrato_g + 9 * gordura_g)
    }
  })

  it("ids são únicos dentro de cada Refeição", () => {
    for (const perfil of PERFIS_REFEICAO_PADRAO) {
      for (const r of perfil.refeicoes) {
        const ids = r.opcoes.map(o => o.id)
        expect(new Set(ids).size, r.id).toBe(ids.length)
      }
    }
  })

  it("o mesmo id tem os mesmos macros e restrições em todo o Banco", () => {
    const porId = new Map<string, string>()
    for (const o of opcoes) {
      const assinatura = JSON.stringify([o.macros, o.restricoes])
      const anterior = porId.get(o.id)
      if (anterior !== undefined) expect(assinatura, o.id).toBe(anterior)
      porId.set(o.id, assinatura)
    }
  })
})

describe("Banco de Opções — restricoes", () => {
  it("toda opção declara restricoes, sem repetição e só com valores conhecidos", () => {
    for (const o of opcoes) {
      expect(o.restricoes, o.id).toBeDefined()
      const r = o.restricoes ?? []
      expect(new Set(r).size, o.id).toBe(r.length)
      for (const x of r) expect(RESTRICOES_ALIMENTARES, o.id).toContain(x)
    }
  })

  // Ingrediente na descrição ⇒ restrição marcada.
  const REGRAS: readonly (readonly [RegExp, readonly RestricaoAlimentar[]])[] = [
    [/whey/, ["suplemento", "lactose"]],
    [/\bovos?\b/, ["ovo"]],
    [/p[ãa]o|p[ãa]es|aveia|macarr/, ["gluten"]],
    [/frango|carne|patinho/, ["carne"]],
    [/leite|iogurte|queijo|muçarela/, ["lactose"]],
    [/amendoim|castanha/, ["oleaginosas"]],
  ]

  it("os ingredientes da descricao estão refletidos em restricoes", () => {
    for (const o of opcoes) {
      const texto = o.descricao.toLowerCase()
      for (const [padrao, exigidas] of REGRAS) {
        if (!padrao.test(texto)) continue
        for (const x of exigidas) expect(o.restricoes, `${o.id}: ${x}`).toContain(x)
      }
    }
  })

  it("exemplos marcados à mão", () => {
    const de = (id: string) => opcoes.find(o => o.id === id)?.restricoes
    expect(de("arroz-feijao-frango")).toEqual(["carne"])
    expect(de("sanduiche-pasta-amendoim")).toEqual(["gluten", "oleaginosas", "lactose"])
    expect(de("pao-com-ovos")).toEqual(["gluten", "ovo"])
    expect(de("refeicao-livre")).toEqual([])
  })

  it("o schema aceita opção sem restricoes (Planos antigos)", () => {
    const antiga = { id: "x", descricao: "x", macros: { kcal: 4, proteina_g: 1, carboidrato_g: 0, gordura_g: 0 } }
    expect(opcaoDeRefeicaoSchema.safeParse(antiga).success).toBe(true)
  })

  it("o schema recusa valor de restrição desconhecido", () => {
    const opcao = {
      id: "x", descricao: "x", macros: { kcal: 4, proteina_g: 1, carboidrato_g: 0, gordura_g: 0 },
      restricoes: ["soja"],
    }
    expect(opcaoDeRefeicaoSchema.safeParse(opcao).success).toBe(false)
  })

  it("o Plano gerado leva as restricoes da opção escolhida", () => {
    const plano = gerarPlano({
      peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
    })
    for (const perfil of plano.perfis_refeicao) {
      for (const r of perfil.refeicoes) {
        const escolhida = r.opcoes[0]
        const doBanco = opcoes.find(o => o.id === escolhida.id)
        expect(escolhida.restricoes, escolhida.id).toEqual(doBanco?.restricoes)
      }
    }
  })
})
