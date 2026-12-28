// Limites de segurança do Motor (ADR-0029, decisão 13), PROVISÓRIOS: dependem de
// revisão de nutricionista (docs/ideias.md).

import type { ObjetivoDePlano } from "@/types/domain"

// Abaixo desta idade o Motor não gera: a fórmula e as metas são de adulto.
export const IDADE_MINIMA = 14
export const MAIORIDADE = 18

export function validarIdade(idade: number): void {
  // Negado de propósito: NaN também é recusado.
  if (!(idade >= IDADE_MINIMA)) throw new Error(`Idade abaixo do mínimo do Motor (${IDADE_MINIMA} anos): ${idade}.`)
}

// Menor de 18 anos não recebe déficit: Cutting vira Manutenção. Os outros
// objetivos não mudam (Bulk para menores está pendente de nutricionista).
export function objetivoEfetivo(objetivo: ObjetivoDePlano, idade: number): ObjetivoDePlano {
  return objetivo === "Cutting" && idade < MAIORIDADE ? "Manutencao" : objetivo
}
