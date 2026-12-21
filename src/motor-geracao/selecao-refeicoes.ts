import type { PerfilDeRefeicao, DiaDaSemana } from "@/types"
import { montarRefeicoes } from "./escala-porcao"

// Seleção de Opções + fator de porção por Perfil de Dia: ver escala-porcao.ts
// (ADR-0011, revisado). Aqui ficam a resolução do perfil do dia e a montagem
// dos perfis do Plano.

// Returns the PerfilDeRefeicao that covers the given day, or undefined if no
// profile covers it. The UI calls this to resolve which meals to display today.
export function resolverPerfilDia(
  perfis: readonly PerfilDeRefeicao[],
  dia: DiaDaSemana,
): PerfilDeRefeicao | undefined {
  return perfis.find(p => (p.dias as readonly string[]).includes(dia))
}

// Builds perfis_refeicao for the Plano by running montarRefeicoes on each
// profile template. Every profile is solved against the same kcal_meta, with
// its own portion factor (ADR-0011: one factor per Perfil de Dia).
export function montarPerfisRefeicao(
  perfis_template: readonly PerfilDeRefeicao[],
  kcal_meta: number,
): readonly PerfilDeRefeicao[] {
  return perfis_template.map(perfil => ({
    dias:      perfil.dias,
    refeicoes: montarRefeicoes(perfil.refeicoes, kcal_meta),
  }))
}
