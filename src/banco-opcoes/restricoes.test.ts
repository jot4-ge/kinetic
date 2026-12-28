import { describe, it, expect } from "vitest"
import {
  BANCO_REFEICOES, CHECKLIST_PADRAO, checklistPara, criarMolde, resolverMoldes, restricoesDaRotina,
} from "@/banco-opcoes"
import type { RefeicoesPorDia, RotinaInformada } from "@/banco-opcoes"

const EVITAVEIS = ["lactose", "gluten", "oleaginosas", "ovo", "carne"] as const
const CONJUNTOS = Array.from({ length: 2 ** EVITAVEIS.length }, (_, bits) => EVITAVEIS.filter((_, i) => (bits >> i) & 1))

// Atleta fictício.
const ROTINA: RotinaInformada = {
  dias_treino: ["Segunda", "Quarta"],
  refeicoes_por_dia: 6,
  acordar: "07:00",
  dormir: "23:00",
  horario_treino: { Segunda: "18:00", Quarta: "18:00" },
}

const resolver = (rotina: RotinaInformada) =>
  resolverMoldes(criarMolde(rotina), BANCO_REFEICOES, restricoesDaRotina(rotina))

// 32 conjuntos de restrições × com e sem whey × 3 a 6 refeições.
const ROTINAS = CONJUNTOS.flatMap(restricoes => [true, false].flatMap(whey =>
  ([3, 4, 5, 6] as RefeicoesPorDia[]).map((refeicoes_por_dia): RotinaInformada =>
    ({ ...ROTINA, refeicoes_por_dia, restricoes, suplementos: { whey, creatina: true } }))))

describe("filtro de restrições (ADR-0029)", () => {
  it("nenhuma candidata tem o que a pessoa evita, e nenhuma Refeição fica vazia", () => {
    for (const rotina of ROTINAS) {
      const evitar = restricoesDaRotina(rotina)
      for (const perfil of resolver(rotina)) for (const r of perfil.refeicoes) {
        expect(r.opcoes.length).toBeGreaterThan(0)
        for (const o of r.opcoes) for (const e of evitar) expect(o.restricoes, `${r.id}/${o.id}`).not.toContain(e)
      }
    }
  })

  it("só tira o que tem de tirar: todas as outras Opções do tipo continuam", () => {
    const rotina = { ...ROTINA, restricoes: ["ovo"] as const }
    for (const [i, molde] of criarMolde(rotina).entries()) for (const slot of molde.slots) {
      const esperadas = BANCO_REFEICOES
        .filter(e => e.tipos.includes(slot.tipo) && !e.opcao.restricoes?.includes("ovo")).map(e => e.opcao.id)
      expect(resolver(rotina)[i].refeicoes.find(r => r.id === slot.id)!.opcoes.map(o => o.id)).toEqual(esperadas)
    }
  })

  it("uma restrição isolada nunca tira uma Refeição, com ou sem whey", () => {
    for (const rotina of ROTINAS.filter(r => r.restricoes!.length <= 1)) {
      for (const p of resolver(rotina)) expect(p.refeicoes, JSON.stringify(rotina)).toHaveLength(rotina.refeicoes_por_dia)
    }
  })

  it("Refeição sem Opção sai do dia: a restrição não é relaxada", () => {
    const rotina = { ...ROTINA, restricoes: ["carne", "ovo", "lactose", "oleaginosas"] as const }
    for (const p of resolver(rotina)) {
      expect(p.refeicoes.map(r => r.id)).not.toContain("ceia")
      expect(p.refeicoes).toHaveLength(5)
    }
  })

  it("quem não usa whey não recebe suplemento, e as Opções de restrição entram", () => {
    const ids = resolver({ ...ROTINA, suplementos: { whey: false, creatina: true } })
      .flatMap(p => p.refeicoes.flatMap(r => r.opcoes)).map(o => o.id)
    expect(ids.filter(id => id.includes("whey") || id === "shake-proteico")).toEqual([])
    expect(ids).toContain("tapioca-frango")
  })

  it("restrições vazias e whey liberado são o mesmo que não informar", () => {
    const informada = { ...ROTINA, restricoes: [], suplementos: { whey: true, creatina: true } }
    expect(resolver(informada)).toEqual(resolver(ROTINA))
  })

  it("restrição desconhecida é erro, não é ignorada", () => {
    const rotina = { ...ROTINA, restricoes: ["soja"] } as unknown as RotinaInformada
    expect(() => criarMolde(rotina)).toThrow("soja")
  })

  // Teto do que foi medido (6 refeições, sem oleaginosas): com ele, o pior Plano fica
  // abaixo de 1 s com CPU 6x (ADR-0029). Se o Banco crescer além disto, meça de novo.
  it("com restrição, nenhum Perfil de Dia passa de 512.000 combinações", () => {
    const maior = Math.max(...ROTINAS.flatMap(r => resolver(r).map(p =>
      p.refeicoes.reduce((total, x) => total * x.opcoes.length, 1))))
    expect(maior).toBeLessThanOrEqual(512_000)
  })
})

describe("checklistPara", () => {
  it("sem creatina, o item de suplementação sai inteiro; o resto fica igual", () => {
    expect(checklistPara({ whey: true, creatina: false })).toEqual(CHECKLIST_PADRAO.filter(i => i.id !== "suplementacao"))
    expect(checklistPara({ whey: false, creatina: false }).some(i => /creatina|vitamina/.test(i.descricao))).toBe(false)
  })

  it("com creatina, ou sem a informação, é o checklist padrão", () => {
    expect(checklistPara({ whey: false, creatina: true })).toBe(CHECKLIST_PADRAO)
    expect(checklistPara()).toBe(CHECKLIST_PADRAO)
  })
})
