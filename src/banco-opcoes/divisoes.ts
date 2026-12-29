// Divisões de treino (ADR-0030): que sessões a semana tem, conforme o número de
// dias, e que movimentos cada sessão pede. Só dado; quem monta é criarDivisao, no
// Motor.
//
// ⚠ PROVISÓRIAS: a tabela, a ordem e o que cada sessão pede precisam da revisão de
// um profissional de educação física antes do uso por terceiros.

import type { PadraoDeMovimento } from "./classificacao-exercicios"

export type IdDeSessao =
  | "corpo-inteiro-a" | "corpo-inteiro-b" | "corpo-inteiro-c"
  | "superior-a" | "superior-b" | "inferior-a" | "inferior-b"
  | "empurrar-a" | "empurrar-b" | "puxar-a" | "puxar-b"
  | "abdomen"

// Em ordem de prioridade: a sessão corta do fim. Os ombros ficam todos em
// Empurrar: em Puxar, o mesmo grupo cairia em dois dias seguidos.
export const VAGAS_DA_SESSAO: Readonly<Record<IdDeSessao, readonly PadraoDeMovimento[]>> = {
  "corpo-inteiro-a": [
    "quadriceps-composto", "peito-composto", "costas-horizontal", "posterior-isolado",
    "ombro-composto", "abdomen", "triceps", "biceps",
  ],
  "corpo-inteiro-b": [
    "posterior-composto", "costas-vertical", "ombro-isolado", "peito-composto",
    "quadriceps-isolado", "abdomen", "biceps", "panturrilha",
  ],
  "corpo-inteiro-c": [
    "quadriceps-composto", "peito-composto", "costas-vertical", "posterior-isolado",
    "ombro-posterior", "panturrilha", "biceps", "triceps",
  ],
  "superior-a": [
    "peito-composto", "costas-horizontal", "ombro-composto", "costas-vertical",
    "biceps", "triceps", "ombro-posterior", "peito-isolado",
  ],
  "superior-b": [
    "costas-vertical", "peito-composto", "ombro-isolado", "costas-horizontal",
    "triceps", "biceps", "peito-isolado", "ombro-posterior",
  ],
  "inferior-a": [
    "quadriceps-composto", "posterior-composto", "quadriceps-isolado", "panturrilha",
    "abdomen", "posterior-isolado", "abdomen", "quadriceps-composto",
  ],
  "inferior-b": [
    "posterior-composto", "quadriceps-composto", "posterior-isolado", "quadriceps-isolado",
    "abdomen", "panturrilha", "abdomen", "quadriceps-composto",
  ],
  "empurrar-a": [
    "peito-composto", "ombro-composto", "triceps", "peito-isolado",
    "ombro-isolado", "ombro-posterior", "triceps", "peito-composto",
  ],
  "empurrar-b": [
    "ombro-composto", "peito-composto", "peito-isolado", "triceps",
    "ombro-posterior", "ombro-isolado", "peito-composto", "triceps",
  ],
  "puxar-a": [
    "costas-vertical", "costas-horizontal", "biceps", "costas-isolado",
    "biceps", "costas-horizontal", "costas-vertical", "biceps",
  ],
  "puxar-b": [
    "costas-horizontal", "costas-vertical", "biceps", "costas-isolado",
    "costas-horizontal", "biceps", "costas-vertical", "biceps",
  ],
  // A sessão curta de quem treina todos os dias.
  "abdomen": ["abdomen", "abdomen", "abdomen", "abdomen"],
}

// Quando não há nenhum exercício do composto para o nível e o local da pessoa, a vaga
// aceita o isolado do mesmo grupo principal.
export const ISOLADO_DO_MESMO_GRUPO: Readonly<Partial<Record<PadraoDeMovimento, PadraoDeMovimento>>> = {
  "peito-composto": "peito-isolado",
  "costas-vertical": "costas-isolado",
  "costas-horizontal": "costas-isolado",
  "ombro-composto": "ombro-isolado",
  "quadriceps-composto": "quadriceps-isolado",
  "posterior-composto": "posterior-isolado",
}

const PERNAS_A = "inferior-a", PERNAS_B = "inferior-b"

// As sessões da semana, na ordem dos dias. Vizinhas nunca repetem grupo principal,
// nem a última com a primeira. `diasSeguidos` só importa com 2 ou 3 dias.
export function sessoesDaSemana(dias: number, diasSeguidos: boolean): readonly IdDeSessao[] {
  switch (dias) {
    case 0: return []
    case 1: return ["corpo-inteiro-a"]
    case 2: return diasSeguidos ? ["superior-a", "inferior-a"] : ["corpo-inteiro-a", "corpo-inteiro-b"]
    case 3: return diasSeguidos
      ? ["empurrar-a", "puxar-a", PERNAS_A]
      : ["corpo-inteiro-a", "corpo-inteiro-b", "corpo-inteiro-c"]
    case 4: return ["superior-a", "inferior-a", "superior-b", "inferior-b"]
    case 5: return ["superior-a", "inferior-a", "empurrar-b", "puxar-b", PERNAS_B]
    case 6: return ["empurrar-a", "puxar-a", PERNAS_A, "empurrar-b", "puxar-b", PERNAS_B]
    case 7: return ["empurrar-a", "abdomen", "puxar-a", PERNAS_A, "empurrar-b", "puxar-b", PERNAS_B]
    default: throw new Error(`Divisão de treino: de 0 a 7 dias, vieram ${dias}.`)
  }
}
