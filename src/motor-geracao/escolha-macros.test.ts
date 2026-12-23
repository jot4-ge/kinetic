import { describe, it, expect } from "vitest"
import {
  escolherCombinacao, escolherPorKcal, faltaDeMacros,
  FAIXA_KCAL_PCT, PISO_PROTEINA_PCT, PESOS_FALTA,
} from "./escolha-macros"
import type { AlvoDoDia, Candidata } from "./escolha-macros"
import type { ObjetivoDePlano, OpcaoDeRefeicao } from "@/types"

// Candidata de uma Opção só: basta para exercitar os critérios de escolha.
function candidata(
  id: string,
  [kcal, proteina_g, carboidrato_g, gordura_g]: readonly [number, number, number, number],
  passos = 0,
  extra: Partial<OpcaoDeRefeicao> = {},
): Candidata {
  const soma = { kcal, proteina_g, carboidrato_g, gordura_g }
  return {
    escolhidas: [{ id, descricao: id, macros: soma, ...extra }],
    fator: 1 + passos / 20,
    distancia_do_fator: Math.abs(passos),
    soma,
  }
}

const alvo = (objetivo: ObjetivoDePlano = "Cutting", kcal_meta = 2000): AlvoDoDia => ({
  kcal_meta, objetivo, macros: { proteina_g: 100, carboidrato_g: 200, gordura_g: 50 },
})

const idDe = (c: Candidata | null) => c?.escolhidas[0].id

describe("parâmetros nomeados (ADR-0027)", () => {
  it("faixa de 1%, piso de 95% e pesos 1:1:2", () => {
    expect(FAIXA_KCAL_PCT).toBe(1)
    expect(PISO_PROTEINA_PCT).toBe(95)
    expect(PESOS_FALTA).toEqual({ proteina: 1, carboidrato: 1, gordura: 2 })
  })
})

describe("faltaDeMacros", () => {
  const { macros } = alvo()
  const falta = (p: number, c: number, g: number) =>
    faltaDeMacros({ kcal: 0, proteina_g: p, carboidrato_g: c, gordura_g: g }, macros)

  it("metas atingidas → zero", () => expect(falta(100, 200, 50)).toBe(0))
  it("sobra não conta", () => expect(falta(180, 260, 90)).toBe(0))
  it("falta em kcal: 4 por g de P e C, 9 por g de G com peso 2", () => {
    expect(falta(90, 200, 50)).toBe(40)
    expect(falta(100, 190, 50)).toBe(40)
    expect(falta(100, 200, 40)).toBe(180)
    expect(falta(90, 190, 40)).toBe(260)
  })
  it("meta de carboidrato zero não quebra", () => {
    expect(faltaDeMacros(
      { kcal: 0, proteina_g: 100, carboidrato_g: 30, gordura_g: 50 },
      { ...macros, carboidrato_g: 0 },
    )).toBe(0)
  })
})

describe("escolherPorKcal (ADR-0011)", () => {
  it("menor desvio, depois fator mais perto de 1, depois ordem do Banco", () => {
    const a = candidata("a", [2010, 0, 0, 0]), b = candidata("b", [2000, 0, 0, 0], 4)
    const c = candidata("c", [2000, 0, 0, 0], 2), d = candidata("d", [2000, 0, 0, 0], -2)
    expect(idDe(escolherPorKcal([a, b, c, d], alvo()))).toBe("c")
    expect(idDe(escolherPorKcal([a, b, d, c], alvo()))).toBe("d")
  })
  it("sem candidatas → null", () => {
    expect(escolherPorKcal([], alvo())).toBeNull()
    expect(escolherCombinacao([], alvo())).toBeNull()
  })
})

describe("escolherCombinacao", () => {
  it("dentro de 1% da meta, os macros decidem; além de 1%, não concorre", () => {
    const exata = candidata("exata", [2000, 80, 200, 50])
    const naFaixa = candidata("na-faixa", [2020, 100, 200, 50])
    const fora = candidata("fora", [2021, 100, 200, 50])
    expect(idDe(escolherCombinacao([exata, naFaixa], alvo()))).toBe("na-faixa")
    expect(idDe(escolherCombinacao([exata, fora], alvo()))).toBe("exata")
  })

  it("ninguém chega a 1%: só as de menor desvio concorrem", () => {
    const perto = candidata("perto", [1800, 50, 100, 20])
    const longe = candidata("longe", [1799, 100, 200, 50])
    const igual = candidata("igual", [1800, 60, 100, 20])
    expect(idDe(escolherCombinacao([perto, longe, igual], alvo()))).toBe("igual")
  })

  it("abaixo da meta: só o objetivo com déficit usa a faixa para baixo", () => {
    const exata = candidata("exata", [2000, 80, 200, 50])
    const abaixo = candidata("abaixo", [1985, 100, 200, 50])
    expect(idDe(escolherCombinacao([exata, abaixo], alvo("Cutting")))).toBe("abaixo")
    for (const o of ["Manutencao", "Bulk", "Recomposicao"] as const) {
      expect(idDe(escolherCombinacao([exata, abaixo], alvo(o)))).toBe("exata")
    }
  })

  it("piso de proteína antes da falta ponderada; acima do piso, a falta decide", () => {
    const magra = candidata("magra", [2000, 95, 150, 20])
    const equilibrada = candidata("equilibrada", [2000, 94, 200, 50])
    const cheia = candidata("cheia", [2000, 100, 150, 20])
    const piso = candidata("piso", [2000, 95, 200, 50])
    expect(idDe(escolherCombinacao([equilibrada, magra], alvo()))).toBe("magra")
    expect(idDe(escolherCombinacao([cheia, piso], alvo()))).toBe("piso")
  })

  it("piso inalcançável: vence quem chega mais perto dele", () => {
    const menos = candidata("menos", [2000, 60, 200, 50])
    const mais = candidata("mais", [2000, 70, 100, 10])
    expect(idDe(escolherCombinacao([menos, mais], alvo()))).toBe("mais")
  })

  it("desempate: fator, depois kcal, depois ordem do Banco", () => {
    const m = [100, 200, 50] as const
    const f2 = candidata("f2", [2000, ...m], 2), f1 = candidata("f1", [2010, ...m], 1)
    const f1b = candidata("f1b", [2005, ...m], -1), f1c = candidata("f1c", [2005, ...m], 1)
    expect(idDe(escolherCombinacao([f2, f1], alvo()))).toBe("f1")
    expect(idDe(escolherCombinacao([f1, f1b, f1c], alvo()))).toBe("f1b")
    expect(idDe(escolherCombinacao([f1, f1c, f1b], alvo()))).toBe("f1c")
  })

  it("Refeição Livre: a kcal decide se ela entra, os macros não", () => {
    const livre = (kcal: number, g: number) => candidata("livre", [kcal, 100, 200, g], 0, { escalavel: false })
    const normal = (kcal: number, g: number) => candidata("normal", [kcal, 100, 200, g])
    expect(idDe(escolherCombinacao([normal(2000, 10), livre(2005, 50)], alvo()))).toBe("normal")
    expect(idDe(escolherCombinacao([livre(2000, 10), normal(2005, 50)], alvo()))).toBe("livre")
  })
})
