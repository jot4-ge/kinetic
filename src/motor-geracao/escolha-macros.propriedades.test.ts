// Propriedades do critério do ADR-0027 sobre entradas fictícias: a grade do
// Motor, perfis de 14 a 17 anos e Bancos reduzidos sorteados (semente fixa).
// O critério antigo (só kcal, ADR-0011) está reescrito aqui, de forma
// independente, como referência.

import { describe, it, expect } from "vitest"
import { calcularNutricao, gerarPlano } from "./index"
import type { EntradaCalculo } from "./index"
import { arredondarPorcao, desvioDoDia, escalarOpcao, montarRefeicoes } from "./escala-porcao"
import type { AlvoDoDia } from "./escolha-macros"
import { PERFIS_REFEICAO_PADRAO } from "@/banco-opcoes"
import type { FatorAtividade, ObjetivoDePlano, OpcaoDeRefeicao, Refeicao } from "@/types"

// ─── Entradas ─────────────────────────────────────────────────────────────────

const SEXOS = ["M", "F"] as const
const OBJETIVOS: ObjetivoDePlano[] = ["Cutting", "Manutencao", "Bulk", "Recomposicao"]

function grade(
  pesos: number[], alturas: number[], idades: number[], fatores: FatorAtividade[], objetivos: ObjetivoDePlano[],
): EntradaCalculo[] {
  return pesos.flatMap(peso_kg => alturas.flatMap(altura_cm => idades.flatMap(idade => SEXOS.flatMap(sexo =>
    fatores.flatMap(fator_atividade => objetivos.map(objetivo =>
      ({ peso_kg, altura_cm, idade, sexo, fator_atividade, objetivo })))))))
}

const ADULTOS = grade([50, 80, 130], [150, 190], [18, 50, 70], ["Sedentario", "MuitoAtivo"], OBJETIVOS)
const JOVENS = grade([40, 55, 75], [150, 180], [14, 15, 16, 17], ["Sedentario", "ExtremamenteAtivo"], ["Manutencao", "Bulk"])

function alvoDe(e: EntradaCalculo): AlvoDoDia {
  const { kcal_meta, macros } = calcularNutricao(e)
  return { kcal_meta: Math.round(kcal_meta), macros, objetivo: e.objetivo }
}

// ─── Bancos ───────────────────────────────────────────────────────────────────

const BANCO = PERFIS_REFEICAO_PADRAO.map(p => p.refeicoes)

// Gerador congruente: sorteio reproduzível, sem Math.random.
function sorteador(semente: number) {
  let x = semente
  return () => (x = (x * 48271) % 2147483647) / 2147483647
}

// Cada Refeição fica com parte das suas Opções, nunca vazia.
function reduzir(refeicoes: readonly Refeicao[], sortear: () => number): readonly Refeicao[] {
  return refeicoes.map(r => {
    const opcoes = r.opcoes.filter(() => sortear() < 0.5)
    return { ...r, opcoes: opcoes.length > 0 ? opcoes : [r.opcoes[Math.floor(sortear() * r.opcoes.length)]] }
  })
}

const sortear = sorteador(20261223)
const REDUZIDOS = Array.from({ length: 15 }, () => BANCO.map(b => reduzir(b, sortear))).flat()

// ─── Critério antigo (ADR-0011): menor desvio, |fator − 1|, ordem do Banco ─────

const somar = (opcoes: readonly OpcaoDeRefeicao[], campo: keyof OpcaoDeRefeicao["macros"]) =>
  opcoes.reduce((s, o) => s + o.macros[campo], 0)

function criterioAntigo(template: readonly Refeicao[], meta: number): readonly OpcaoDeRefeicao[] {
  let melhor: { opcoes: readonly OpcaoDeRefeicao[]; desvio: number; passos: number } | null = null
  const visitar = (i: number, escolhidas: readonly OpcaoDeRefeicao[]): void => {
    if (i < template.length) {
      for (const o of template[i].opcoes) visitar(i + 1, [...escolhidas, o])
      return
    }
    const fixas = somar(escolhidas.filter(o => o.escalavel === false), "kcal")
    const escalaveis = somar(escolhidas.filter(o => o.escalavel !== false), "kcal")
    const fator = arredondarPorcao((meta - fixas) / escalaveis)
    const opcoes = escolhidas.map(o => escalarOpcao(o, fator))
    const desvio = Math.abs(somar(opcoes, "kcal") - meta)
    const passos = Math.abs(Math.round(fator * 20) - 20)
    if (!melhor || desvio < melhor.desvio || (desvio === melhor.desvio && passos < melhor.passos)) {
      melhor = { opcoes, desvio, passos }
    }
  }
  visitar(0, [])
  return melhor!.opcoes
}

const temLivre = (opcoes: readonly OpcaoDeRefeicao[]) => opcoes.some(o => o.escalavel === false)

// ─── Propriedades ─────────────────────────────────────────────────────────────

const CENARIOS = [
  { nome: "grade de adultos, Banco inteiro", entradas: ADULTOS, bancos: BANCO },
  { nome: "14 a 17 anos, Banco inteiro", entradas: JOVENS, bancos: BANCO },
  { nome: "Bancos reduzidos", entradas: ADULTOS.filter((_, i) => i % 9 === 0), bancos: REDUZIDOS },
]

describe.each(CENARIOS)("ADR-0027 — $nome", ({ entradas, bancos }) => {
  const casos = entradas.flatMap(e => {
    const alvo = alvoDe(e)
    return bancos.map(template => {
      const refeicoes = montarRefeicoes(template, alvo)
      return { alvo, template, refeicoes, nova: refeicoes.map(r => r.opcoes[0]), antiga: criterioAntigo(template, alvo.kcal_meta) }
    })
  })
  const desvio = (opcoes: readonly OpcaoDeRefeicao[], alvo: AlvoDoDia) => somar(opcoes, "kcal") - alvo.kcal_meta

  it("uma Opção por Refeição, e o critério muda parte dos cardápios", () => {
    expect(casos.every(c => c.refeicoes.every(r => r.opcoes.length === 1))).toBe(true)
    expect(casos.some(c => c.nova.some((o, i) => o.id !== c.antiga[i].id))).toBe(true)
  })

  it("é determinístico", () => {
    for (const c of casos.filter((_, i) => i % 5 === 0)) expect(montarRefeicoes(c.template, c.alvo)).toEqual(c.refeicoes)
  })

  it("fator em [0,7; 1,5], em passos de 0,05", () => {
    for (const o of casos.flatMap(c => c.nova)) {
      expect(o.porcao).toBeGreaterThanOrEqual(0.7)
      expect(o.porcao).toBeLessThanOrEqual(1.5)
      expect(Math.round(o.porcao! * 20) / 20).toBe(o.porcao)
    }
  })

  it("kcal: nunca pior que o critério antigo além da faixa de 1%", () => {
    for (const { alvo, nova, antiga } of casos) {
      const limite = Math.max(alvo.kcal_meta / 100, Math.abs(desvio(antiga, alvo)))
      expect(Math.abs(desvio(nova, alvo)), JSON.stringify(alvo)).toBeLessThanOrEqual(limite)
    }
  })

  it("nenhum aviso de ±3% que o critério antigo não daria", () => {
    for (const { alvo, refeicoes, antiga } of casos) {
      if (Math.abs(desvio(antiga, alvo)) > 0.03 * alvo.kcal_meta) continue
      expect(desvioDoDia(refeicoes, alvo.kcal_meta).fora_da_tolerancia).toBe(false)
    }
  })

  it("nenhum déficit novo fora do Cutting", () => {
    const semDeficit = casos.filter(c => c.alvo.objetivo !== "Cutting")
    expect(semDeficit.length).toBeGreaterThan(0)
    for (const { alvo, nova, antiga } of semDeficit) {
      expect(-desvio(nova, alvo), JSON.stringify(alvo)).toBeLessThanOrEqual(Math.abs(desvio(antiga, alvo)))
    }
  })

  it("piso de 95% da proteína: nunca perdido onde o critério antigo o alcançava", () => {
    for (const { alvo, nova, antiga } of casos) {
      const piso = 95 * alvo.macros.proteina_g
      if (100 * somar(antiga, "proteina_g") < piso) continue
      expect(100 * somar(nova, "proteina_g")).toBeGreaterThanOrEqual(piso)
    }
  })

  it("a Refeição Livre entra exatamente quando entraria pela kcal", () => {
    for (const { nova, antiga } of casos) expect(temLivre(nova)).toBe(temLivre(antiga))
  })
})

it("sem dado de entrada a mais no Plano: as Opções só têm os campos já conhecidos", () => {
  const conhecidos = ["descricao", "escalavel", "id", "macros", "porcao", "restricoes"]
  for (const o of gerarPlano(ADULTOS[0]).perfis_refeicao.flatMap(p => p.refeicoes.flatMap(r => r.opcoes))) {
    expect(conhecidos).toEqual(expect.arrayContaining(Object.keys(o)))
  }
})
