import type { ChecklistItemTemplate } from "@/types"
import type { SuplementosInformados } from "./criar-molde"

// Product-approved default checklist items (see CONTEXT.md — "Checklist").
export const CHECKLIST_PADRAO: readonly ChecklistItemTemplate[] = [
  { id: "agua-completa",      descricao: "Beber toda a água do dia" },
  { id: "dormir-7h",          descricao: "Dormir pelo menos 7 horas" },
  { id: "sem-pular-refeicao", descricao: "Não pular nenhuma refeição" },
  { id: "suplementacao",      descricao: "Tomar creatina e vitaminas" },
]

// Quem disse que não usa creatina fica sem o item de suplementação, inteiro
// (ADR-0029). Sem a informação, o checklist padrão.
export function checklistPara(suplementos?: SuplementosInformados): readonly ChecklistItemTemplate[] {
  if (suplementos?.creatina !== false) return CHECKLIST_PADRAO
  return CHECKLIST_PADRAO.filter(item => item.id !== "suplementacao")
}
