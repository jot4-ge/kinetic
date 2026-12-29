// Os exercícios que já foram para o aparelho das pessoas (ADR-0031): os 43 originais
// e, no fim da referência, os 20 do PR 4d (ADR-0030). Exercício novo entra nela. Planos
// gravados guardam só o id e leem a prescrição na hora: um id não pode sair do
// Banco nem mudar de séries, repetições ou grupos. Prescrição nova pede id novo.
// O nome fica de fora, porque pode ser corrigido. Exercício novo é aceito.
import { describe, expect, it } from "vitest"
import type { Exercicio, ExercicioId } from "@/types"
import { BANCO_EXERCICIOS } from "./index"
import congelados from "./exercicios.golden.json"

function problemas(banco: readonly Exercicio[]): string[] {
  const porId = new Map<string, Exercicio>(banco.map(e => [e.id, e]))
  return Object.entries(congelados).flatMap(([id, congelado]) => {
    const atual = porId.get(id)
    if (!atual) return [`${id}: saiu do Banco`]
    return (["series", "repeticao", "grupos_musculares"] as const)
      .filter(campo => JSON.stringify(atual[campo]) !== JSON.stringify(congelado[campo]))
      .map(campo => `${id}: mudou ${campo}`)
  })
}

const comPrimeiro = (mudanca: Partial<Exercicio>) => [{ ...BANCO_EXERCICIOS[0], ...mudanca }, ...BANCO_EXERCICIOS.slice(1)]
const primeiro = BANCO_EXERCICIOS[0].id

describe("ids e prescrição congelados", () => {
  it("os 63 continuam no Banco, com as mesmas séries, repetições e grupos", () => {
    expect(Object.keys(congelados)).toHaveLength(63)
    expect(problemas(BANCO_EXERCICIOS)).toEqual([])
  })

  it("nenhum id se repete no Banco", () => {
    expect(new Set(BANCO_EXERCICIOS.map(e => e.id)).size).toBe(BANCO_EXERCICIOS.length)
  })

  it("nenhum nome alega saúde", () => {
    expect(BANCO_EXERCICIOS.map(e => e.nome).filter(n => /sa[uú]de|manguito|les[aã]o|preven|postura/i.test(n))).toEqual([])
  })

  it("aceita exercício novo e nome corrigido", () => {
    expect(problemas([...BANCO_EXERCICIOS, { ...BANCO_EXERCICIOS[0], id: "exercicio-novo" as ExercicioId }])).toEqual([])
    expect(problemas(comPrimeiro({ nome: "Nome corrigido" }))).toEqual([])
  })

  it("acusa id que sumiu e cada campo da prescrição que mudou", () => {
    expect(problemas(BANCO_EXERCICIOS.slice(1))).toEqual([`${primeiro}: saiu do Banco`])
    expect(problemas(comPrimeiro({ series: 9 }))).toEqual([`${primeiro}: mudou series`])
    expect(problemas(comPrimeiro({ repeticao: { tipo: "Falha" } }))).toEqual([`${primeiro}: mudou repeticao`])
    expect(problemas(comPrimeiro({ grupos_musculares: ["Costas"] }))).toEqual([`${primeiro}: mudou grupos_musculares`])
  })
})
