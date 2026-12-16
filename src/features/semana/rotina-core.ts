// Rotina de treino (ADR-0021, fase 4) — núcleo puro. Os dias de treino vêm das
// sessões do Plano; a Rotina só guarda horário e duração de cada dia, e vale
// para todas as semanas daquele dia da semana.

import type { DiaDaSemana, RotinaDeTreino, TreinoNaRotina } from "@/types"

const ORDEM: readonly DiaDaSemana[] = ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"]

export function treinoNaRotina(rotina: RotinaDeTreino | undefined, dia: DiaDaSemana): TreinoNaRotina | null {
  return rotina?.treinos.find((t) => t.dia_da_semana === dia) ?? null
}

// Define (ou substitui) o horário e a duração de um dia, mantendo no máximo
// uma entrada por dia e a ordem domingo → sábado.
export function definirTreinoNaRotina(rotina: RotinaDeTreino | undefined, treino: TreinoNaRotina): RotinaDeTreino {
  const outros = (rotina?.treinos ?? []).filter((t) => t.dia_da_semana !== treino.dia_da_semana)
  const treinos = [...outros, treino].sort((a, b) => ORDEM.indexOf(a.dia_da_semana) - ORDEM.indexOf(b.dia_da_semana))
  return { treinos }
}
