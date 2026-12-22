import type { DiaDaSemana, SessaoTreino } from "@/types"
import { SESSOES_SEMANA } from "@/banco-opcoes"

// Builds the SessaoTreino[] for the Plano by filtering SESSOES_SEMANA to only
// the days in dias_treino. Days in dias_treino that have no template (e.g.
// Sexta — no gym session) are silently skipped.
//
// tem_jj é legado (ADR-0024): o jiu-jítsu é registrado só como Atividade livre
// (ADR-0023), e nada lê o campo. O Motor grava sempre false; o campo segue no
// schema para que Planos antigos (que o têm true) continuem válidos e imutáveis.
export function montarSessoesTreino(dias_treino: readonly DiaDaSemana[]): readonly SessaoTreino[] {
  return SESSOES_SEMANA
    .filter(template => dias_treino.includes(template.dia_da_semana))
    .map((template): SessaoTreino => ({
      id:             `sessao-${template.dia_da_semana.toLowerCase()}`,
      dia_da_semana:  template.dia_da_semana,
      slots:          template.slots,
      tem_jj:         false,
    }))
}
