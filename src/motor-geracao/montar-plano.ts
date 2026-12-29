import type {
  ChecklistItemTemplate,
  Macros,
  ObjetivoDePlano,
  DiaDaSemana,
  PlanoAtivo,
  RestricaoAlimentar,
  SessaoTreino,
} from "@/types"
import { BANCO_REFEICOES, MOLDES_PADRAO, CHECKLIST_PADRAO, resolverMoldes } from "@/banco-opcoes"
import type { Molde } from "@/banco-opcoes"
import { montarPerfisRefeicao } from "./selecao-refeicoes"
import { montarSessoesTreino }  from "./selecao-treino"

// Content of a Plano without persistence-layer metadata
// (id, usuario_id, autor_id, criado_em, vigencia — assigned by Camada de Persistência).
export type ConteudoDoPlano = Omit<
  PlanoAtivo,
  "id" | "usuario_id" | "autor_id" | "criado_em" | "vigencia"
>

export interface EntradaMontagem {
  readonly kcal_meta:  number
  readonly macros:     Macros
  readonly objetivo:   ObjetivoDePlano
  readonly peso_kg:    number
  readonly dias_treino?: readonly DiaDaSemana[] // filtra as sessões do preset
  // As sessões da divisão pela rotina (ADR-0030). Ausentes = o preset.
  readonly sessoes_treino?: readonly SessaoTreino[]
  // Quantas refeições, quando e com que Opções (ADR-0028). Ausente = MOLDES_PADRAO.
  readonly moldes?:      readonly Molde[]
  // O que o cardápio não pode conter (ADR-0029). Ausente = nada a evitar.
  readonly evitar?:      readonly RestricaoAlimentar[]
  readonly checklist?:   readonly ChecklistItemTemplate[] // ausente = CHECKLIST_PADRAO
}

// Default training schedule — 5 gym days. Sexta has no gym template in
// SESSOES_SEMANA → no SessaoTreino for Sex. O jiu-jítsu não é entrada do Motor
// (ADR-0024): registra-se como Atividade livre.
const DIAS_TREINO_PADRAO: readonly DiaDaSemana[] = [
  "Segunda", "Terca", "Quarta", "Quinta", "Sabado",
]

// ADR-0010: hydration target is fixed at 35 ml/kg — does not vary by training day.
const ML_POR_KG_HIDRATACAO = 35

function metaAgua(peso_kg: number): number {
  return ML_POR_KG_HIDRATACAO * peso_kg
}

export function montarConteudoDoPlano(entrada: EntradaMontagem): ConteudoDoPlano {
  const {
    kcal_meta,
    macros,
    objetivo,
    peso_kg,
    dias_treino = DIAS_TREINO_PADRAO,
    sessoes_treino = montarSessoesTreino(dias_treino),
    moldes      = MOLDES_PADRAO,
    evitar      = [],
    checklist   = CHECKLIST_PADRAO,
  } = entrada

  // Uma meta só: a arredondada, que o Plano guarda e o Motor persegue.
  const meta_calorica_diaria = Math.round(kcal_meta)

  return {
    objetivo,
    meta_calorica_diaria,
    meta_proteina_diaria_g:     macros.proteina_g,
    meta_carboidrato_diaria_g:  macros.carboidrato_g,
    meta_gordura_diaria_g:      macros.gordura_g,
    meta_agua_diaria_ml:        metaAgua(peso_kg),
    perfis_refeicao:            montarPerfisRefeicao(resolverMoldes(moldes, BANCO_REFEICOES, evitar), {
      kcal_meta: meta_calorica_diaria, macros, objetivo,
    }),
    sessoes_treino,
    checklist_template:         checklist,
  }
}
