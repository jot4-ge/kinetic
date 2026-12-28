// O Motor soma o dia em metades e em colunas numéricas (ADR-0029). Aqui a escolha
// do ADR-0027 está reescrita do jeito direto, uma combinação por vez, e as duas têm
// de dar o mesmo cardápio, inclusive nos empates.

import { describe, it, expect } from "vitest"
import { gerarPlanoComAvisos } from "./index"
import { arredondarPorcao, escalarOpcao, montarRefeicoes } from "./escala-porcao"
import type { AlvoDoDia } from "./escolha-macros"
import { criarMolde, resolverMoldes } from "@/banco-opcoes"
import type { RotinaInformada } from "@/banco-opcoes"
import type { ObjetivoDePlano, OpcaoDeRefeicao, Refeicao } from "@/types"

// ─── Referência: uma combinação por vez ───────────────────────────────────────

const soma = (os: readonly OpcaoDeRefeicao[], campo: keyof OpcaoDeRefeicao["macros"]) =>
  os.reduce((s, o) => s + o.macros[campo], 0)
const fixa = (o: OpcaoDeRefeicao) => o.escalavel === false

function porOrdem<T>(itens: readonly T[], criterio: (x: T) => readonly number[]): T {
  // sort é estável: empate total mantém a ordem do Banco.
  return itens.map(x => ({ x, k: criterio(x) }))
    .sort((a, b) => a.k.reduce((d, v, i) => d || v - b.k[i], 0))[0].x
}

function referencia(template: readonly Refeicao[], alvo: AlvoDoDia): readonly OpcaoDeRefeicao[] {
  const todas = template
    .reduce<OpcaoDeRefeicao[][]>((cs, r) => cs.flatMap(c => r.opcoes.map(o => [...c, o])), [[]])
    .map(c => {
      const escalaveis = soma(c.filter(o => !fixa(o)), "kcal")
      const fator = escalaveis > 0 ? arredondarPorcao((alvo.kcal_meta - soma(c.filter(fixa), "kcal")) / escalaveis) : 1
      const opcoes = c.map(o => escalarOpcao(o, fator))
      const saldo = soma(opcoes, "kcal") - alvo.kcal_meta
      return { opcoes, saldo, passos: Math.abs(Math.round(fator * 20) - 20), livres: c.map(o => (fixa(o) ? o.id : "")).join() }
    })
  const melhorKcal = porOrdem(todas, c => [Math.abs(c.saldo), c.passos])
  const melhor = Math.abs(melhorKcal.saldo)
  const limite = Math.max(melhor, alvo.kcal_meta / 100)
  const concorrem = todas.filter(c =>
    c.livres === melhorKcal.livres && c.saldo <= limite && -c.saldo <= (alvo.objetivo === "Cutting" ? limite : melhor))
  const { proteina_g, carboidrato_g, gordura_g } = alvo.macros
  return porOrdem(concorrem, ({ opcoes, passos, saldo }) => [
    Math.max(0, 95 * proteina_g - 100 * soma(opcoes, "proteina_g")),
    4 * Math.max(0, proteina_g - soma(opcoes, "proteina_g")) +
      4 * Math.max(0, carboidrato_g - soma(opcoes, "carboidrato_g")) +
      18 * Math.max(0, gordura_g - soma(opcoes, "gordura_g")),
    passos,
    Math.abs(saldo),
  ]).opcoes
}

const escolhidas = (template: readonly Refeicao[], alvo: AlvoDoDia) =>
  montarRefeicoes(template, alvo).map(r => r.opcoes[0])

// ─── Entradas fictícias ───────────────────────────────────────────────────────

const OBJETIVOS: readonly ObjetivoDePlano[] = ["Cutting", "Manutencao", "Bulk", "Recomposicao"]
const ALVOS: readonly AlvoDoDia[] = OBJETIVOS.flatMap(objetivo => [
  { objetivo, kcal_meta: 1500, macros: { proteina_g: 120, carboidrato_g: 150, gordura_g: 50 } },
  { objetivo, kcal_meta: 2509, macros: { proteina_g: 176, carboidrato_g: 307, gordura_g: 64 } },
  { objetivo, kcal_meta: 4200, macros: { proteina_g: 210, carboidrato_g: 620, gordura_g: 98 } },
])

// Gerador congruente: sorteio reproduzível, sem Math.random.
let x = 20261228
const sortear = (n: number) => Math.floor(((x = (x * 48271) % 2147483647) / 2147483647) * n)

// Macros de poucos valores possíveis, para haver muitos empates; 1 em 6 Opções
// não é escalável, também misturada a outras na mesma Refeição.
const bancoSorteado = (): readonly Refeicao[] =>
  Array.from({ length: 1 + sortear(6) }, (_, r) => ({
    id: `r${r}`, nome: `r${r}`, horario: "08:00",
    opcoes: Array.from({ length: 1 + sortear(4) }, (_, o) => ({
      id: `r${r}o${o}`, descricao: "x",
      macros: {
        kcal: 200 + 100 * sortear(3), proteina_g: 10 + 10 * sortear(3),
        carboidrato_g: 20 + 10 * sortear(3), gordura_g: 5 + 5 * sortear(2),
      },
      ...(sortear(6) === 0 && { escalavel: false }),
    })),
  }))

describe("a escolha é a mesma da enumeração direta", () => {
  const rotina = (extra: Partial<RotinaInformada>): RotinaInformada => ({
    dias_treino: ["Segunda"], refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00", ...extra,
  })

  it.each<[string, Partial<RotinaInformada>]>([
    ["3 refeições", { refeicoes_por_dia: 3 }],
    ["4 refeições", {}],
    ["Refeição Livre no jantar", { refeicoes_livres: [{ dia: "Sabado", refeicao: "jantar" }] }],
    ["sem carne nem lactose", { restricoes: ["carne", "lactose"] }],
    ["sem oleaginosas", { restricoes: ["oleaginosas"] }],
  ])("Banco real: %s", (_, extra) => {
    const r = rotina(extra)
    for (const { refeicoes } of resolverMoldes(criarMolde(r), undefined, r.restricoes)) {
      for (const alvo of ALVOS) expect(escolhidas(refeicoes, alvo)).toEqual(referencia(refeicoes, alvo))
    }
  })

  it("400 Bancos sorteados, cheios de empates", () => {
    for (let i = 0; i < 400; i++) {
      const banco = bancoSorteado()
      const alvo = { ...ALVOS[i % ALVOS.length], kcal_meta: 600 + 50 * sortear(60) }
      expect(escolhidas(banco, alvo), JSON.stringify({ banco, alvo })).toEqual(referencia(banco, alvo))
    }
  })
})

// 6 refeições sem oleaginosas: 512 mil combinações no dia sem treino e 307 mil em
// cada posição do pré-treino. Uma combinação por vez, este Plano leva mais de 1 s
// sem limite de CPU. O critério (abaixo de 1 s com CPU 6x) é medido no Chromium; o
// teto aqui só pega a volta do custo antigo.
it("pior caso de combinações: Plano abaixo de 1 s", () => {
  const gerar = () => gerarPlanoComAvisos({
    peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Cutting",
    rotina: {
      dias_treino: ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"], refeicoes_por_dia: 6,
      acordar: "07:00", dormir: "23:00", restricoes: ["oleaginosas"],
      horario_treino: { Segunda: "07:00", Terca: "09:30", Quarta: "14:30", Quinta: "16:00", Sexta: "17:00", Sabado: "22:00" },
    },
  })
  // O menor de três: o que o Motor custa, sem a disputa de CPU com outros testes.
  const tempos = [1, 2, 3].map(() => {
    const inicio = performance.now()
    expect(gerar().plano.perfis_refeicao).toHaveLength(7)
    return performance.now() - inicio
  })
  expect(Math.min(...tempos)).toBeLessThan(1000)
})
