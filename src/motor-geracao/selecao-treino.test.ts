import { describe, it, expect } from "vitest"
import { montarSessoesTreino } from "./selecao-treino"
import { SESSOES_SEMANA } from "@/banco-opcoes"
import type { DiaDaSemana } from "@/types"

const DIAS_PADRAO_TREINO: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sabado"]

describe("SESSOES_SEMANA (banco de treinos)", () => {
  it("contém 5 sessões (Seg/Ter/Qua/Qui/Sab)", () => {
    expect(SESSOES_SEMANA.length).toBe(5)
  })

  it("cobre os dias corretos", () => {
    const dias = SESSOES_SEMANA.map(s => s.dia_da_semana)
    expect(dias).toContain("Segunda")
    expect(dias).toContain("Terca")
    expect(dias).toContain("Quarta")
    expect(dias).toContain("Quinta")
    expect(dias).toContain("Sabado")
    expect(dias).not.toContain("Sexta")   // não é dia de academia
    expect(dias).not.toContain("Domingo") // descanso
  })

  it("todos os slots têm ordem ≥ 1", () => {
    SESSOES_SEMANA.forEach(s =>
      s.slots.forEach(slot =>
        expect(slot.ordem).toBeGreaterThanOrEqual(1)
      )
    )
  })

  it("todos os slots têm pelo menos uma OpcaoDeExercicio", () => {
    SESSOES_SEMANA.forEach(s =>
      s.slots.forEach(slot =>
        expect(slot.opcoes.length).toBeGreaterThan(0)
      )
    )
  })

  it("Segunda (Treino A) tem 5 slots (Peito + Tríceps)", () => {
    const seg = SESSOES_SEMANA.find(s => s.dia_da_semana === "Segunda")!
    expect(seg.slots.length).toBe(5)
  })

  it("Sábado (Treino C) tem 11 slots (Pernas + Abdômen + Finisher Costas)", () => {
    const sab = SESSOES_SEMANA.find(s => s.dia_da_semana === "Sabado")!
    expect(sab.slots.length).toBe(11)
  })

  it("IDs de slot são únicos dentro de cada sessão", () => {
    SESSOES_SEMANA.forEach(s => {
      const ids = s.slots.map(slot => slot.id)
      const uniq = new Set(ids)
      expect(uniq.size).toBe(ids.length)
    })
  })
})

describe("montarSessoesTreino", () => {
  it("retorna array vazio se dias_treino é vazio", () => {
    const resultado = montarSessoesTreino([])
    expect(resultado).toHaveLength(0)
  })

  it("retorna apenas os dias que estão em dias_treino", () => {
    const resultado = montarSessoesTreino(["Segunda", "Quarta"])
    expect(resultado).toHaveLength(2)
    const dias = resultado.map(s => s.dia_da_semana)
    expect(dias).toContain("Segunda")
    expect(dias).toContain("Quarta")
    expect(dias).not.toContain("Terca")
    expect(dias).not.toContain("Quinta")
    expect(dias).not.toContain("Sabado")
  })

  it("com dias_treino padrão, retorna 5 sessões", () => {
    const resultado = montarSessoesTreino(DIAS_PADRAO_TREINO)
    expect(resultado).toHaveLength(5)
  })

  it("tem_jj é legado: sempre false (ADR-0024)", () => {
    const resultado = montarSessoesTreino(DIAS_PADRAO_TREINO)
    expect(resultado.length).toBeGreaterThan(0)
    resultado.forEach(s => expect(s.tem_jj).toBe(false))
  })

  it("Sexta em dias_treino é ignorada (não há template para Sex)", () => {
    const resultado = montarSessoesTreino(["Sexta"])
    // Não há SessaoTreinoTemplate para Sexta no Banco → resultado vazio
    expect(resultado).toHaveLength(0)
  })

  it("IDs de SessaoTreino são únicos", () => {
    const resultado = montarSessoesTreino(DIAS_PADRAO_TREINO)
    const ids = resultado.map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("slots de cada sessão são os do Banco (não modificados)", () => {
    const resultado = montarSessoesTreino(["Segunda"])
    const seg = resultado[0]
    const template = SESSOES_SEMANA.find(t => t.dia_da_semana === "Segunda")!
    expect(seg.slots.length).toBe(template.slots.length)
    expect(seg.slots[0].id).toBe(template.slots[0].id)
  })

  it("é determinístico: mesmo input → mesmo output", () => {
    const r1 = montarSessoesTreino(DIAS_PADRAO_TREINO)
    const r2 = montarSessoesTreino(DIAS_PADRAO_TREINO)
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2))
  })
})
