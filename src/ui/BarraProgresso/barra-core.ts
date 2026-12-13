/** Percentual inteiro, preso entre 0 e 100. Sem máximo válido, 0. */
export function percentualDaBarra(valor: number, max: number): number {
  if (max <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((valor / max) * 100)))
}
