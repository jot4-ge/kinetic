// Propriedades da divisão de treino (ADR-0030) nas 127 combinações de dias.

import { describe, it, expect } from "vitest"
import { criarDivisao, EXERCICIOS_POR_TEMPO } from "./criar-divisao"
import { BANCO_EXERCICIOS, CLASSIFICACAO_EXERCICIOS } from "@/banco-opcoes"
import { sessaoTreinoSchema } from "@/types"
import type { DiaDaSemana, GrupoMuscular, SessaoTreino } from "@/types"

const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]
const COMBINACOES = Array.from({ length: 127 }, (_, i) => SEMANA.filter((_, d) => ((i + 1) >> d) & 1))
const GRANDES: readonly GrupoMuscular[] = ["Peito", "Costas", "Ombros", "Quadriceps", "Isquiotibiais"]

const EXERCICIOS = new Map(BANCO_EXERCICIOS.map(e => [e.id as string, e]))
const idsDe = (s: SessaoTreino) => s.slots.flatMap(slot => slot.opcoes.map(o => o.exercicio_id as string))
const gruposDe = (s: SessaoTreino) => new Set(idsDe(s).map(id => EXERCICIOS.get(id)!.grupos_musculares[0]))
const divisoes = COMBINACOES.map(dias => ({ dias, sessoes: criarDivisao(dias) }))

describe("divisão de treino — 127 combinações de dias", () => {
  it("todo dia pedido tem exatamente uma sessão, na ordem da semana, e nenhum outro tem", () => {
    expect(divisoes).toHaveLength(127)
    for (const { dias, sessoes } of divisoes) expect(sessoes.map(s => s.dia_da_semana)).toEqual(dias)
  })

  it("nenhuma sessão vazia, curta (fora a de abdômen dos sete dias) ou com exercício repetido", () => {
    for (const { dias, sessoes } of divisoes) {
      const curtas = sessoes.filter(s => s.slots.length < EXERCICIOS_POR_TEMPO[60])
      expect(curtas.map(s => [...gruposDe(s)]), dias.join()).toEqual(dias.length === 7 ? [["Abdomen"]] : [])
      for (const s of sessoes) {
        expect(s.slots.length).toBeGreaterThanOrEqual(3)
        expect(new Set(idsDe(s)).size, s.id).toBe(s.slots.length)
      }
    }
  })

  it("não há duas sessões com os mesmos exercícios na semana, nem ids repetidos", () => {
    for (const { dias, sessoes } of divisoes) {
      expect(new Set(sessoes.map(s => idsDe(s).sort().join())).size, dias.join()).toBe(dias.length)
      expect(new Set(sessoes.map(s => s.id)).size).toBe(dias.length)
    }
  })

  it("nenhum grupo principal em dois dias seguidos, inclusive domingo e segunda", () => {
    for (const { dias, sessoes } of divisoes) {
      if (dias.length === 1) continue
      for (const s of sessoes) {
        const amanha = SEMANA[(SEMANA.indexOf(s.dia_da_semana) + 1) % 7]
        const seguinte = sessoes.find(x => x.dia_da_semana === amanha)
        if (!seguinte) continue
        const repetidos = [...gruposDe(s)].filter(g => gruposDe(seguinte).has(g))
        expect(repetidos, `${dias}: ${s.id} e ${seguinte.id}`).toEqual([])
      }
    }
  })

  it("peito, costas, ombros, quadríceps e isquiotibiais aparecem toda semana", () => {
    for (const { dias, sessoes } of divisoes) {
      const grupos = new Set(sessoes.flatMap(s => [...gruposDe(s)]))
      expect(GRANDES.filter(g => !grupos.has(g)), dias.join()).toEqual([])
    }
  })

  it("só exercícios do Banco, e nenhum de nível avançado", () => {
    for (const id of divisoes.flatMap(d => d.sessoes.flatMap(idsDe))) {
      expect(EXERCICIOS.has(id), id).toBe(true)
      expect(CLASSIFICACAO_EXERCICIOS[id].nivel, id).not.toBe("avancado")
    }
  })

  it("cabe no schema atual, com ids que o preset não usa", () => {
    const doPreset = new Set(["sessao-segunda", "sessao-terca", "sessao-quarta", "sessao-quinta", "sessao-sabado"])
    for (const s of divisoes.flatMap(d => d.sessoes)) {
      expect(sessaoTreinoSchema.parse(s)).toEqual(s)
      expect(doPreset.has(s.id)).toBe(false)
    }
  })

  it("é determinística e não depende da ordem em que os dias vêm", () => {
    for (const { dias, sessoes } of divisoes) expect(criarDivisao([...dias].reverse())).toEqual(sessoes)
  })

  it.each<[string, readonly DiaDaSemana[], readonly string[]]>([
    ["2 separados", ["Sexta", "Domingo"], ["corpo-inteiro-a", "corpo-inteiro-b"]],
    ["domingo e segunda são seguidos", ["Segunda", "Domingo"], ["superior-a", "inferior-a"]],
    ["3 separados", ["Segunda", "Quarta", "Sexta"], ["corpo-inteiro-a", "corpo-inteiro-b", "corpo-inteiro-c"]],
    ["3 com dias seguidos", ["Segunda", "Terca", "Quinta"], ["empurrar-a", "puxar-a", "inferior-a"]],
    ["4", ["Segunda", "Terca", "Quinta", "Sexta"], ["superior-a", "inferior-a", "superior-b", "inferior-b"]],
    ["5", SEMANA.slice(0, 5), ["superior-a", "inferior-a", "empurrar-b", "puxar-b", "inferior-b"]],
    ["6", SEMANA.slice(0, 6), ["empurrar-a", "puxar-a", "inferior-a", "empurrar-b", "puxar-b", "inferior-b"]],
    ["7", SEMANA, ["empurrar-a", "abdomen", "puxar-a", "inferior-a", "empurrar-b", "puxar-b", "inferior-b"]],
  ])("a tabela aprovada: %s", (_, dias, esperadas) => {
    expect(criarDivisao(dias).map(s => s.id)).toEqual(dias.map((d, i) => `sessao-${d.toLowerCase()}-${esperadas[i]}`))
  })

  it("sem dias, sem sessões; dia repetido ou desconhecido é erro", () => {
    expect(criarDivisao([])).toEqual([])
    expect(() => criarDivisao(["Segunda", "Segunda"])).toThrow("repetido")
    expect(() => criarDivisao(["Feriado" as DiaDaSemana])).toThrow("Feriado")
  })
})
