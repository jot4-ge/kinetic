import { describe, it, expect } from "vitest"
import { BANCO_EXERCICIOS } from "./exercicios"
import { CLASSIFICACAO_EXERCICIOS } from "./classificacao-exercicios"
import type { LocalDeTreino, NivelDeExperiencia, PadraoDeMovimento } from "./classificacao-exercicios"
import type { GrupoMuscular } from "@/types"

const GRUPO: Readonly<Record<PadraoDeMovimento, GrupoMuscular>> = {
  "peito-composto": "Peito", "peito-isolado": "Peito", "triceps": "Triceps",
  "costas-vertical": "Costas", "costas-horizontal": "Costas", "costas-isolado": "Costas", "biceps": "Biceps",
  "ombro-composto": "Ombros", "ombro-isolado": "Ombros", "ombro-posterior": "Ombros", "trapezio": "Ombros",
  "quadriceps-composto": "Quadriceps", "quadriceps-isolado": "Quadriceps",
  "posterior-composto": "Isquiotibiais", "posterior-isolado": "Isquiotibiais", "panturrilha": "Panturrilha",
  "abdomen": "Abdomen",
}
const LOCAIS: readonly LocalDeTreino[] = ["casa-sem-equipamento", "casa-halteres", "academia"]
const NIVEIS: readonly NivelDeExperiencia[] = ["iniciante", "intermediario", "avancado"]

describe("classificação dos exercícios (ADR-0030)", () => {
  it("cobre o Banco inteiro, e nada além dele", () => {
    expect(Object.keys(CLASSIFICACAO_EXERCICIOS).sort()).toEqual(BANCO_EXERCICIOS.map(e => e.id as string).sort())
  })

  it("o padrão de movimento bate com o grupo principal do exercício", () => {
    for (const e of BANCO_EXERCICIOS) {
      expect(GRUPO[CLASSIFICACAO_EXERCICIOS[e.id].padrao], e.id).toBe(e.grupos_musculares[0])
    }
  })

  it("iniciante não recebe exercício até a falha", () => {
    for (const e of BANCO_EXERCICIOS.filter(e => e.repeticao.tipo === "Falha")) {
      expect(CLASSIFICACAO_EXERCICIOS[e.id].nivel, e.id).not.toBe("iniciante")
    }
  })

  // A matriz do ADR-0030: exercícios disponíveis para iniciante / intermediário /
  // avançado. Mudou aqui, muda lá.
  it.each<[LocalDeTreino, Partial<Record<GrupoMuscular, string>>]>([
    ["academia", {
      Peito: "4/9/9", Costas: "5/7/7", Ombros: "5/6/7", Biceps: "4/6/6", Triceps: "2/2/2",
      Quadriceps: "2/4/4", Isquiotibiais: "1/2/2", Panturrilha: "1/1/1", Abdomen: "4/5/5",
    }],
    ["casa-halteres", {
      Peito: "2/4/4", Costas: "1/2/2", Ombros: "3/4/5", Biceps: "2/3/3", Triceps: "1/1/1", Abdomen: "3/4/4",
    }],
    ["casa-sem-equipamento", { Peito: "0/1/1", Abdomen: "3/4/4" }],
  ])("cobertura: %s", (local, esperada) => {
    const cabe = BANCO_EXERCICIOS.filter(e =>
      LOCAIS.indexOf(CLASSIFICACAO_EXERCICIOS[e.id].local) <= LOCAIS.indexOf(local))
    const grupos = [...new Set(cabe.map(e => e.grupos_musculares[0]))]
    expect(Object.fromEntries(grupos.map(g => [g, NIVEIS.map((_, n) => cabe.filter(e =>
      e.grupos_musculares[0] === g && NIVEIS.indexOf(CLASSIFICACAO_EXERCICIOS[e.id].nivel) <= n).length).join("/")])))
      .toEqual(esperada)
  })
})
