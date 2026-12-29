// Motor de Geração — ADR-0005: determinístico, sem IA
// Etapa 1: cálculo nutricional (TMB → TDEE → kcal_meta → macros)
// Etapa 2: seleção do Banco de Opções (refeições + treinos → ConteudoDoPlano)

// ─── Etapa 1 — funções e constantes ──────────────────────────────────────────
export { calcularTMB }                                                         from "./calculo-tmb"
export { calcularTDEE, calcularKcalMeta, FATORES_ATIVIDADE, AJUSTES_OBJETIVO } from "./calculo-calorico"
export { calcularMacros, PROTEINA_G_POR_KG, GORDURA_MIN_G_POR_KG }            from "./calculo-macros"

// ─── Etapa 2 — funções e tipos ────────────────────────────────────────────────
export { montarPerfisRefeicao, resolverPerfilDia } from "./selecao-refeicoes"
export {
  montarRefeicoes, escalarOpcao, arredondarPorcao, porcaoDaOpcao, desvioDoDia,
  PORCAO_MIN, PORCAO_MAX, PASSO_PORCAO, TOLERANCIA_META,
} from "./escala-porcao"
export type { DesvioDoDia } from "./escala-porcao"
export { FAIXA_KCAL_PCT, PISO_PROTEINA_PCT, PESOS_FALTA } from "./escolha-macros"
export type { AlvoDoDia } from "./escolha-macros"
export { montarSessoesTreino }                from "./selecao-treino"
export { criarDivisao }                       from "./criar-divisao"
export { montarConteudoDoPlano }              from "./montar-plano"
export type { ConteudoDoPlano, EntradaMontagem } from "./montar-plano"

export { IDADE_MINIMA, MAIORIDADE, PISO_KCAL } from "./limites"
export { avisosDaMeta, avisosDoTreino, calcularAvisos } from "./avisos"
export type { AvisoDaGeracao }                from "./avisos"

// ─── Tipos intermediários ─────────────────────────────────────────────────────
import type { Macros, ObjetivoDePlano, FatorAtividade, DiaDaSemana } from "@/types"

export interface ResultadoNutricional {
  readonly objetivo:  ObjetivoDePlano // o efetivo, que o Plano grava (ADR-0029)
  readonly tmb_kcal:  number
  readonly tdee_kcal: number
  readonly kcal_meta: number          // a efetiva, nunca abaixo do piso
  readonly no_piso:   boolean         // a meta calculada subiu para o piso
  readonly macros:    Macros
}

export interface EntradaCalculo {
  readonly peso_kg:         number
  readonly altura_cm:       number
  readonly idade:           number
  readonly sexo:            "M" | "F"
  readonly fator_atividade: FatorAtividade
  readonly objetivo:        ObjetivoDePlano
}

// ─── Pipelines ────────────────────────────────────────────────────────────────
import { calcularTMB }                   from "./calculo-tmb"
import { calcularTDEE, calcularKcalMeta } from "./calculo-calorico"
import { calcularMacros }                from "./calculo-macros"
import { criarDivisao }                  from "./criar-divisao"
import { montarConteudoDoPlano }         from "./montar-plano"
import type { ConteudoDoPlano }          from "./montar-plano"
import { MAIORIDADE, aplicarPisoKcal, objetivoEfetivo, validarIdade } from "./limites"
import { avisosDaMeta, calcularAvisos }  from "./avisos"
import type { AvisoDaGeracao }           from "./avisos"
import { checklistPara, criarMolde, restricoesDaRotina, treinoDaRotina } from "@/banco-opcoes"
import type { Molde, RotinaInformada }   from "@/banco-opcoes"

// Etapa 1: biometria + objetivo → resultado nutricional completo
export function calcularNutricao(entrada: EntradaCalculo): ResultadoNutricional {
  validarIdade(entrada.idade)
  const objetivo  = objetivoEfetivo(entrada.objetivo, entrada.idade)
  const tmb_kcal  = calcularTMB(entrada)
  const tdee_kcal = calcularTDEE(tmb_kcal, entrada.fator_atividade)
  const calculada = calcularKcalMeta(tdee_kcal, objetivo)
  const kcal_meta = aplicarPisoKcal(calculada, entrada.sexo)
  const macros    = calcularMacros({ kcal_meta, peso_kg: entrada.peso_kg, objetivo })
  return { objetivo, tmb_kcal, tdee_kcal, kcal_meta, no_piso: kcal_meta !== calculada, macros }
}

// Full pipeline (Etapa 1 + Etapa 2): entrada do Usuário → ConteudoDoPlano pronto
// para ser persistido pela Camada de Persistência com id, usuario_id, criado_em, etc.
export interface EntradaGerarPlano extends EntradaCalculo {
  readonly dias_treino?: readonly DiaDaSemana[]
  readonly moldes?:      readonly Molde[] // ausente = MOLDES_PADRAO (ADR-0028)
  // Rotina informada (ADR-0029, ADR-0030): dela saem os Moldes e a divisão de treino, então
  // não vem junto de `moldes` nem de `dias_treino`. Só o app atual gera sem ela.
  readonly rotina?:      RotinaInformada
}

// O Plano e, à parte, o que a pessoa precisa saber sobre ele. Os avisos nunca são
// gravados no Plano (ADR-0029); sem rotina, só saem os da meta.
export interface PlanoComAvisos {
  readonly plano:  ConteudoDoPlano
  readonly avisos: readonly AvisoDaGeracao[]
}

export function gerarPlano(entrada: EntradaGerarPlano): ConteudoDoPlano {
  return gerarPlanoComAvisos(entrada).plano
}

export function gerarPlanoComAvisos(entrada: EntradaGerarPlano): PlanoComAvisos {
  const { rotina } = entrada
  if (rotina && (entrada.moldes || entrada.dias_treino)) {
    throw new Error("Com rotina, não informe moldes nem dias_treino: eles saem dela.")
  }
  const nutricao = calcularNutricao(entrada)
  const moldes = entrada.moldes ?? criarMolde(rotina)
  const menor = entrada.idade < MAIORIDADE
  const plano = montarConteudoDoPlano({
    kcal_meta:   nutricao.kcal_meta,
    macros:      nutricao.macros,
    objetivo:    nutricao.objetivo,
    peso_kg:     entrada.peso_kg,
    dias_treino: entrada.dias_treino,
    sessoes_treino: rotina && criarDivisao(rotina.dias_treino, { treino: treinoDaRotina(rotina), menor }),
    moldes,
    evitar:      restricoesDaRotina(rotina),
    checklist:   checklistPara(rotina?.suplementos),
  })
  const daMeta = avisosDaMeta({ pedido: entrada.objetivo, nutricao })
  return { plano, avisos: rotina ? [...daMeta, ...calcularAvisos({ rotina, menor, moldes, plano })] : daMeta }
}
