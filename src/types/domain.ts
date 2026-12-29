// ─── IDB Store name constants ─────────────────────────────────────────────────
// Import from here in src/persistencia/ — never use raw strings.

export const STORE_USUARIOS       = "usuarios"            as const
export const STORE_PLANOS         = "planos"              as const
export const STORE_EXERCICIOS     = "exercicios"          as const
export const STORE_REGISTROS      = "registros_aderencia" as const
export const STORE_REGISTROS_PESO = "registros_peso"      as const
export const STORE_ATIVIDADES_LIVRES = "atividades_livres" as const

// ─── Branded IDs (only for fields that cross IDB store boundaries) ────────────
// Internal IDs (slugs unique within a parent record) stay as plain string.

export type UsuarioId      = string & { readonly _brand: "UsuarioId" }
export type PlanoId        = string & { readonly _brand: "PlanoId" }
export type ExercicioId    = string & { readonly _brand: "ExercicioId" }
export type RegistroId     = string & { readonly _brand: "RegistroId" }
export type RegistroPesoId = string & { readonly _brand: "RegistroPesoId" }
export type AtividadeLivreId = string & { readonly _brand: "AtividadeLivreId" }

// Temporal brands: prevent passing a full timestamp where only a date is expected.
export type ISODate      = string & { readonly _brand: "ISODate" }       // "YYYY-MM-DD"
export type ISOTimestamp = string & { readonly _brand: "ISOTimestamp" }  // ISO-8601 with time

// ─── Closed enums ─────────────────────────────────────────────────────────────

export type GrupoMuscular =
  | "Peito"
  | "Triceps"
  | "Costas"
  | "Biceps"
  | "Ombros"
  | "Quadriceps"
  | "Gluteo"
  | "Isquiotibiais"
  | "Panturrilha"
  | "Abdomen"

export type DiaDaSemana =
  | "Segunda"
  | "Terca"
  | "Quarta"
  | "Quinta"
  | "Sexta"
  | "Sabado"
  | "Domingo"

export type ObjetivoDePlano = "Cutting" | "Manutencao" | "Bulk" | "Recomposicao"

export type FatorAtividade =
  | "Sedentario"
  | "LevementeAtivo"
  | "ModeramenteAtivo"
  | "MuitoAtivo"
  | "ExtremamenteAtivo"

export type StatusDeRefeicao = "Seguiu" | "NaoSeguiu"

// ─── Repeticao — discriminated union (ADR-0009) ───────────────────────────────
// Five variants; exhaustive switch on `tipo` gives compile-time completeness.

export interface RepeticaoFaixa {
  readonly tipo: "Faixa"
  readonly min: number
  readonly max: number
}

export interface RepeticaoFixo {
  readonly tipo: "Fixo"
  readonly valor: number
}

export interface RepeticaoFalha {
  readonly tipo: "Falha"
}

export interface RepeticaoTempo {
  readonly tipo: "Tempo"
  readonly min: number // seconds
  readonly max: number // seconds
}

export interface RepeticaoPiramide {
  readonly tipo: "Piramide"
  readonly sequencia: readonly number[]
}

export type Repeticao =
  | RepeticaoFaixa
  | RepeticaoFixo
  | RepeticaoFalha
  | RepeticaoTempo
  | RepeticaoPiramide

// ─── Macros — shared value object ─────────────────────────────────────────────

export interface Macros {
  readonly kcal: number
  readonly proteina_g: number
  readonly carboidrato_g: number
  readonly gordura_g: number
}

// ─── Banco de Opções: Exercicio — top-level IDB store (STORE_EXERCICIOS) ──────
// Curated globally; referenced by FK from OpcaoDeExercicio inside each Plano.

export interface Exercicio {
  readonly id: ExercicioId
  readonly nome: string
  readonly grupos_musculares: readonly GrupoMuscular[]
  readonly series: number
  readonly repeticao: Repeticao
}

// ─── Diet structure (embedded inside Plano) ────────────────────────────────────

// O que uma Opção de Refeição CONTÉM e que alguém pode precisar evitar
// (sem lactose, sem glúten, vegetariano, sem suplemento...). resolverMoldes
// tira as Opções que a pessoa evita (ADR-0029). "oleaginosas" inclui amendoim;
// "carne" inclui frango e qualquer carne; "lactose" inclui whey concentrado.
export const RESTRICOES_ALIMENTARES = [
  "lactose", "gluten", "oleaginosas", "ovo", "carne", "suplemento",
] as const
export type RestricaoAlimentar = (typeof RESTRICOES_ALIMENTARES)[number]

export interface OpcaoDeRefeicao {
  readonly id: string       // local slug — unique within parent Refeicao
  readonly descricao: string
  // No Banco: macros da porção-base. No Plano: macros JÁ escalados por `porcao`
  // (ADR-0011), de modo que os consumidores seguem lendo `macros` direto.
  readonly macros: Macros
  // Banco: false = o Motor nunca escala esta Opção (ex.: Refeição Livre, cuja
  // descrição promete "abaixo de 1000 kcal"). Ausente = escalável.
  readonly escalavel?: boolean
  // Banco: o que a Opção contém (ver RestricaoAlimentar). Vazio = nada da lista
  // (ou escolha livre, como a Refeição Livre). Ausente em Planos antigos.
  readonly restricoes?: readonly RestricaoAlimentar[]
  // Plano: fator de porção aplicado pelo Motor (passo 0,05, em [0,7; 1,5]).
  // Ausente (Plano anterior ao ADR-0011 revisado) = fator 1.
  readonly porcao?: number
}

export interface Refeicao {
  readonly id: string       // local slug — unique within parent Plano
  readonly nome: string     // e.g. "Café da manhã", "Almoço"
  readonly horario: string  // "HH:MM", display only
  readonly opcoes: readonly OpcaoDeRefeicao[]
}

// Groups Refeicoes that share the same eating pattern for one or more days.
// Symmetric to SessaoTreino (ADR-0012). Motor selects one OpcaoDeRefeicao per
// slot; after generation each refeicao.opcoes.length === 1.
export interface PerfilDeRefeicao {
  readonly dias:      readonly DiaDaSemana[]
  readonly refeicoes: readonly Refeicao[]
}

// ─── Training structure (embedded inside Plano) ────────────────────────────────
// Symmetric to Refeicao/OpcaoDeRefeicao on the exercise side.

export interface OpcaoDeExercicio {
  readonly id: string              // local slug — unique within parent SlotDeExercicio
  readonly exercicio_id: ExercicioId  // FK → STORE_EXERCICIOS
}

export interface SlotDeExercicio {
  readonly id: string              // local slug — unique within parent SessaoTreino
  readonly ordem: number
  readonly opcoes: readonly OpcaoDeExercicio[]
}

export interface SessaoTreino {
  readonly id: string              // local slug — unique within parent Plano
  readonly dia_da_semana: DiaDaSemana
  readonly slots: readonly SlotDeExercicio[]
  // Legado (ADR-0024): nada lê. Planos antigos podem ter true (imutáveis,
  // ADR-0003); o Motor grava sempre false. JJ é Atividade livre (ADR-0023).
  readonly tem_jj: boolean
}

// ─── Checklist template (embedded inside Plano) ────────────────────────────────
// Defines the items AND their display order.
// RegistroDeAderencia.checklist uses these IDs as keys; render in template order.

export interface ChecklistItemTemplate {
  readonly id: string       // local slug — unique within parent Plano
  readonly descricao: string
}

// ─── PeriodoDeVigencia — discriminated union (ADR-0002) ───────────────────────
// Ativo: no end date. Arquivado: end date always present — no null-check needed.

export interface PeriodoDeVigenciaAtivo {
  readonly status: "ativo"
  readonly inicio: ISODate
}

export interface PeriodoDeVigenciaArquivado {
  readonly status: "arquivado"
  readonly inicio: ISODate
  readonly fim: ISODate
}

export type PeriodoDeVigencia = PeriodoDeVigenciaAtivo | PeriodoDeVigenciaArquivado

// ─── Plano — top-level IDB store (STORE_PLANOS) ───────────────────────────────
// Immutable after creation (ADR-0003). Changes create a new Plano and archive
// this one. PlanoAtivo and PlanoArquivado are distinct types so a function typed
// (p: PlanoAtivo) is a compile error if you pass a PlanoArquivado.

interface PlanoBase {
  readonly id: PlanoId
  readonly usuario_id: UsuarioId     // owner (ADR-0006)
  readonly autor_id: UsuarioId       // author — equals usuario_id in Camada 1 (ADR-0004)

  readonly objetivo: ObjetivoDePlano
  readonly meta_calorica_diaria: number        // kcal
  readonly meta_proteina_diaria_g: number
  readonly meta_carboidrato_diaria_g: number
  readonly meta_gordura_diaria_g: number
  readonly meta_agua_diaria_ml: number

  readonly perfis_refeicao: readonly PerfilDeRefeicao[]
  readonly sessoes_treino: readonly SessaoTreino[]
  readonly checklist_template: readonly ChecklistItemTemplate[]

  readonly criado_em: ISOTimestamp

  // ADR-0032: a rotina que gerou este Plano, gravada na criação e nunca alterada.
  // Ausente = gerado sem Rotina informada.
  readonly rotina_informada?: RotinaInformada
}

export interface PlanoAtivo extends PlanoBase {
  readonly vigencia: PeriodoDeVigenciaAtivo
}

export interface PlanoArquivado extends PlanoBase {
  readonly vigencia: PeriodoDeVigenciaArquivado
}

export type Plano = PlanoAtivo | PlanoArquivado

// ─── Rotina informada — ADR-0029, ADR-0030 ───────────────────────────────────

export type RefeicoesPorDia = 3 | 4 | 5 | 6

export type IdDeSlotGerado =
  | "cafe-da-manha" | "lanche-manha" | "almoco" | "lanche" | "pre-treino" | "jantar" | "ceia"

// A Refeição Livre ocupa o almoço ou o jantar de um dia da semana.
export interface RefeicaoLivreInformada {
  readonly dia: DiaDaSemana
  readonly refeicao?: "almoco" | "jantar" // ausente = almoço
}

// Hoje, um dia por semana. A Rotina já recebe uma lista: liberar mais dias é
// mudar este número (ADR-0029).
export const MAX_REFEICOES_LIVRES = 1

export const TEMPOS_DE_TREINO = [30, 45, 60, 75] as const
export type TempoDeTreino = (typeof TEMPOS_DE_TREINO)[number]

// Do mais equipado ao menos. "casa-halteres" = halteres e banco.
export const LOCAIS_DE_TREINO = ["academia", "casa-halteres", "casa-sem-equipamento"] as const
export type LocalDeTreino = (typeof LOCAIS_DE_TREINO)[number]

export const NIVEIS_DE_EXPERIENCIA = ["iniciante", "intermediario", "avancado"] as const
export type NivelDeExperiencia = (typeof NIVEIS_DE_EXPERIENCIA)[number]

// O que escolhe os exercícios da divisão (ADR-0030). `tempo_min` não é a duração de
// cada dia, que é agenda e muda à vontade (ADR-0021).
export interface TreinoInformado {
  readonly tempo_min: TempoDeTreino // limita quantos exercícios cada sessão tem
  readonly experiencia: NivelDeExperiencia
  readonly local: LocalDeTreino
}

export interface SuplementosInformados {
  readonly whey: boolean     // false = saem as Opções com whey
  readonly creatina: boolean // false = sai o item de suplementação do checklist
}

// O que a pessoa informa para o Motor. Não é a Rotina de treino do Usuario
// (ADR-0021). Horários são "HH:MM". No Plano, é o instantâneo da rotina que o
// gerou (ADR-0032).
export interface RotinaInformada {
  readonly dias_treino: readonly DiaDaSemana[]
  readonly refeicoes_por_dia: RefeicoesPorDia
  readonly acordar: string
  readonly dormir: string // antes de `acordar` no relógio = depois da meia-noite
  // Início do treino por dia. Dia sem horário: o pré-treino fica onde estaria o lanche.
  readonly horario_treino?: Readonly<Partial<Record<DiaDaSemana, string>>>
  // Edições sobre os horários propostos; valem para todos os dias com o slot.
  readonly horarios?: Readonly<Partial<Record<IdDeSlotGerado, string>>>
  readonly refeicoes_livres?: readonly RefeicaoLivreInformada[] // ausente ou vazia = desligada
  // O que a pessoa evita; "carne" = vegetariano. O whey tem campo próprio.
  readonly restricoes?: readonly Exclude<RestricaoAlimentar, "suplemento">[]
  readonly suplementos?: SuplementosInformados // ausente = não informado: nada muda
  readonly treino?: TreinoInformado // ausente = 60 min, intermediário, academia
}

// O que a pessoa quer agora, no Usuario (ADR-0032). Sem o horário de treino: a
// fonte dele é a Rotina de treino, juntada na hora de gerar.
export type RotinaDesejada = Omit<RotinaInformada, "horario_treino"> & { readonly horario_treino?: never }

// ─── Rotina de treino (embedded inside Usuario) — ADR-0021 ───────────────────
// Mutável, fora do Plano. Os DIAS de treino vêm das sessões do Plano vigente;
// a Rotina só diz horário e duração de cada um. Entrada de dia sem sessão é
// ignorada na leitura. Planejamento: não entra na Aderência. O Motor só recebe o
// horário, e só quando há Rotina informada (ADR-0032).

export interface TreinoNaRotina {
  readonly dia_da_semana: DiaDaSemana
  readonly horario: string       // "HH:MM"
  readonly duracao_min: number   // inteiro, 1..600
}

export interface RotinaDeTreino {
  readonly treinos: readonly TreinoNaRotina[]  // no máximo um por dia da semana
}

// ─── Usuario — top-level IDB store (STORE_USUARIOS) ──────────────────────────
// Includes Motor de Geração inputs (Mifflin-St Jeor) and a denormalized
// plano_ativo_id so loading the active plan is a single IDB get() with no scan.

export interface Usuario {
  readonly id: UsuarioId
  readonly nome: string
  readonly email: string

  // Motor de Geração inputs
  readonly peso_kg: number
  readonly altura_cm: number
  readonly idade: number
  readonly sexo: "M" | "F"
  readonly fator_atividade: FatorAtividade
  readonly objetivo: ObjetivoDePlano

  readonly plano_ativo_id: PlanoId | null  // null until first plan is generated
  readonly criado_em: ISOTimestamp

  // ADR-0021 (fase 4): opcional — Usuários gravados antes não o têm.
  readonly rotina_treino?: RotinaDeTreino

  // ADR-0032: opcional e mutável. Ausente = não informada.
  readonly rotina_informada?: RotinaDesejada
}

// ─── Registro de Refeição — discriminated union (ADR-0001) ────────────────────
// Seguiu requires opcao_seguida_id. NaoSeguiu cannot have it.
// macros_reais is optional on both: override canonical macros for that day.

export interface RegistroDeRefeicaoSeguiu {
  readonly refeicao_id: string             // matches Refeicao.id in the active Plano
  readonly status: "Seguiu"
  readonly opcao_seguida_id: string        // required — matches OpcaoDeRefeicao.id
  readonly macros_reais?: Macros
}

export interface RegistroDeRefeicaoNaoSeguiu {
  readonly refeicao_id: string
  readonly status: "NaoSeguiu"
  // opcao_seguida_id intentionally absent
  readonly macros_reais?: Macros           // optionally log what was actually eaten
}

export type RegistroDeRefeicao = RegistroDeRefeicaoSeguiu | RegistroDeRefeicaoNaoSeguiu

// ─── Registro de Exercício ─────────────────────────────────────────────────────

export interface RegistroDeExercicio {
  readonly slot_id: string               // matches SlotDeExercicio.id
  readonly opcao_escolhida_id: string    // matches OpcaoDeExercicio.id
  readonly series_realizadas?: number    // optional: actual sets performed
  readonly repeticao_realizada?: Repeticao  // optional: actual reps/time/etc
}

// ─── RegistroDeAderencia — top-level IDB store (STORE_REGISTROS) ──────────────
// Two timestamps (ADR-0008):
//   data        — device date at creation, immutable, defines the calendar day
//   editado_em  — updated on every subsequent edit, null until first edit
//
// All fields readonly; updates use spread-copy in the Camada de Persistência.
// IDB indexes needed: [usuario_id, data] and [plano_id, data].

export interface RegistroDeAderencia {
  readonly id: RegistroId
  readonly usuario_id: UsuarioId
  readonly plano_id: PlanoId          // bound to the Plano active on `data` — immutable

  readonly data: ISODate              // immutable (ADR-0008)
  readonly editado_em: ISOTimestamp | null  // null on initial creation

  readonly registros_refeicao: readonly RegistroDeRefeicao[]
  readonly agua_consumida_ml: number | null
  readonly treino_realizado: boolean | null
  // Legado (ADR-0023/0024): nada mais grava (nasce null). Registros antigos
  // com true aparecem em /dia/:data como "Jiu-jítsu · registro anterior"
  // (atividades-do-dia-core), além do Calendário e do Histórico.
  readonly jj_realizado: boolean | null
  // Keys = ChecklistItemTemplate.id; render order from Plano.checklist_template
  readonly checklist: Readonly<Record<string, boolean>>
  readonly registros_exercicio: readonly RegistroDeExercicio[]
}

// ─── RegistroDePeso — top-level IDB store (STORE_REGISTROS_PESO) ──────────────
// ADR-0018: no máximo um por dia (garantido pelo repositório, não pelo chamador),
// editável (editado_em, padrão ADR-0008) mas sem operação de delete — a série
// temporal de peso não é apagável.

export interface RegistroDePeso {
  readonly id: RegistroPesoId
  readonly usuario_id: UsuarioId

  readonly data: ISODate                    // imutável — define o dia (ADR-0008)
  readonly peso_kg: number
  readonly criado_em: ISOTimestamp
  readonly editado_em: ISOTimestamp | null  // null até a primeira edição
}

// ─── AtividadeLivre — top-level IDB store (STORE_ATIVIDADES_LIVRES) ──────────
// ADR-0023: atividade física declarada fora do Plano. Sem plano_id, fora da
// Aderência, sem estado "realizada" no v1. Ponto único; editável e apagável.

export type TipoAtividadeFixo = "JiuJitsu" | "Corrida" | "Caminhada" | "Futebol" | "Natacao"

export type TipoAtividadeLivre =
  | { readonly tipo: TipoAtividadeFixo }
  | { readonly tipo: "Outra"; readonly nome: string }  // nome: 1..40 caracteres

export interface AtividadeLivre {
  readonly id: AtividadeLivreId
  readonly usuario_id: UsuarioId

  readonly data: ISODate
  readonly atividade: TipoAtividadeLivre
  readonly horario: string       // "HH:MM"
  readonly duracao_min: number   // inteiro, 1..600

  readonly criado_em: ISOTimestamp
  readonly editado_em: ISOTimestamp | null  // null até a primeira edição (ADR-0008)
}
