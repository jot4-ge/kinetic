import { describe, it, expect } from "vitest"
import { BANCO_EXERCICIOS } from "./exercicios"
import { CLASSIFICACAO_EXERCICIOS } from "./classificacao-exercicios"
import type { PadraoDeMovimento } from "./classificacao-exercicios"
import type { GrupoMuscular, LocalDeTreino, NivelDeExperiencia } from "@/types"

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
      Peito: "5/10/10", Costas: "8/10/10", Ombros: "6/7/8", Biceps: "5/7/7", Triceps: "4/4/4",
      Quadriceps: "6/9/9", Isquiotibiais: "4/6/6", Panturrilha: "3/3/4", Abdomen: "4/5/5",
    }],
    ["casa-halteres", {
      Peito: "3/5/5", Costas: "4/5/5", Ombros: "4/5/6", Biceps: "3/4/4", Triceps: "3/3/3",
      Quadriceps: "4/5/5", Isquiotibiais: "2/3/3", Panturrilha: "2/2/2", Abdomen: "3/4/4",
    }],
    ["casa-sem-equipamento", {
      Peito: "0/1/1", Quadriceps: "1/1/1", Isquiotibiais: "1/1/1", Panturrilha: "1/1/1", Abdomen: "3/4/4",
    }],
  ])("cobertura: %s", (local, esperada) => {
    const cabe = BANCO_EXERCICIOS.filter(e =>
      LOCAIS.indexOf(CLASSIFICACAO_EXERCICIOS[e.id].local) <= LOCAIS.indexOf(local))
    const grupos = [...new Set(cabe.map(e => e.grupos_musculares[0]))]
    expect(Object.fromEntries(grupos.map(g => [g, NIVEIS.map((_, n) => cabe.filter(e =>
      e.grupos_musculares[0] === g && NIVEIS.indexOf(CLASSIFICACAO_EXERCICIOS[e.id].nivel) <= n).length).join("/")])))
      .toEqual(esperada)
  })
})
