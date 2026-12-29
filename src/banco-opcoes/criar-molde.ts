// Molde a partir da Rotina informada (ADR-0029). Função pura e determinística.
//
// Sem rotina, os Moldes padrão (o app atual). Com rotina, um Molde genérico:
// 3 a 6 refeições, pré-treino só em dia de treino, horários propostos e todas as
// Opções do Banco do tipo de cada slot, na ordem do Banco (ADR-0027). O que a
// pessoa evita sai depois, em resolverMoldes.

import { RESTRICOES_ALIMENTARES } from "@/types"
import type { DiaDaSemana, RestricaoAlimentar } from "@/types"
import { BANCO_REFEICOES } from "./banco-refeicoes"
import type { TipoDeRefeicao } from "./banco-refeicoes"
import { LOCAIS_DE_TREINO, NIVEIS_DE_EXPERIENCIA } from "./classificacao-exercicios"
import type { LocalDeTreino, NivelDeExperiencia } from "./classificacao-exercicios"
import { MOLDES_PADRAO } from "./moldes"
import type { Molde, SlotDoMolde } from "./moldes"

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

// O que a pessoa informa. Não é persistido, e não é a Rotina de treino do
// Usuario (ADR-0021). Horários são "HH:MM".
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

export type TempoDeTreino = 30 | 45 | 60 | 75
export const TEMPOS_DE_TREINO: readonly TempoDeTreino[] = [30, 45, 60, 75]

// O que escolhe os exercícios da divisão (ADR-0030). `tempo_min` não é a duração de
// cada dia, que é agenda e muda à vontade (ADR-0021).
export interface TreinoInformado {
  readonly tempo_min: TempoDeTreino // limita quantos exercícios cada sessão tem
  readonly experiencia: NivelDeExperiencia
  readonly local: LocalDeTreino
}

// Valor desconhecido é erro: ignorá-lo daria um treino que a pessoa não pediu.
export function treinoDaRotina({ treino }: Pick<RotinaInformada, "treino">): TreinoInformado {
  if (!treino) return { tempo_min: 60, experiencia: "intermediario", local: "academia" }
  const { tempo_min, experiencia, local } = treino
  if (!TEMPOS_DE_TREINO.includes(tempo_min)) throw new Error(`Rotina: tempo de treino desconhecido, "${tempo_min}".`)
  if (!NIVEIS_DE_EXPERIENCIA.includes(experiencia)) throw new Error(`Rotina: experiência desconhecida, "${experiencia}".`)
  if (!LOCAIS_DE_TREINO.includes(local)) throw new Error(`Rotina: local de treino desconhecido, "${local}".`)
  return treino
}

export interface SuplementosInformados {
  readonly whey: boolean     // false = saem as Opções com whey
  readonly creatina: boolean // false = sai o item de suplementação do checklist
}

// As restrições que o cardápio tem de respeitar. Valor desconhecido é erro:
// ignorá-lo deixaria passar o que a pessoa pediu para evitar.
export function restricoesDaRotina(rotina?: RotinaInformada): readonly RestricaoAlimentar[] {
  const evitar: readonly RestricaoAlimentar[] = rotina?.restricoes ?? []
  for (const r of evitar) {
    if (!RESTRICOES_ALIMENTARES.includes(r)) throw new Error(`Rotina: restrição desconhecida, "${r}".`)
  }
  return rotina?.suplementos?.whey === false ? [...evitar, "suplemento"] : evitar
}

// O slot da Refeição Livre em cada dia. Valor desconhecido é erro: ignorá-lo
// geraria um Plano sem o que a pessoa pediu.
function slotsLivres(rotina: RotinaInformada): ReadonlyMap<DiaDaSemana, IdDeSlotGerado> {
  const livres = rotina.refeicoes_livres ?? []
  if (livres.length > MAX_REFEICOES_LIVRES) {
    throw new Error(`Rotina: no máximo ${MAX_REFEICOES_LIVRES} Refeição Livre por semana, vieram ${livres.length}.`)
  }
  return new Map(livres.map(({ dia, refeicao = "almoco" }) => {
    if (!DIAS.includes(dia)) throw new Error(`Rotina: dia da Refeição Livre desconhecido, "${dia}".`)
    if (refeicao !== "almoco" && refeicao !== "jantar") {
      throw new Error(`Rotina: a Refeição Livre é no almoço ou no jantar, veio "${String(refeicao)}".`)
    }
    return [dia, refeicao]
  }))
}

const DIAS: readonly DiaDaSemana[] = [
  "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo",
]

const NOMES: Readonly<Record<IdDeSlotGerado, string>> = {
  "cafe-da-manha": "Café da manhã",
  "lanche-manha": "Lanche da manhã",
  "almoco": "Almoço",
  "lanche": "Lanche",
  "pre-treino": "Pré-treino",
  "jantar": "Jantar",
  "ceia": "Ceia",
}

const TIPOS: Readonly<Record<IdDeSlotGerado, TipoDeRefeicao>> = {
  "cafe-da-manha": "cafe",
  "lanche-manha": "lanche",
  "almoco": "principal",
  "lanche": "lanche",
  "pre-treino": "pre-treino",
  "jantar": "principal",
  "ceia": "ceia",
}

// Minutos mínimos acordado: abaixo disso as refeições não cabem em ordem.
const VIGILIA_MINIMA = 12 * 60
const DIA = 24 * 60

interface Horario {
  readonly id: IdDeSlotGerado
  readonly minutos: number // contados da meia-noite do dia em que se acorda
}

function minutosDe(hhmm: string, campo: string): number {
  const partes = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  if (!partes) throw new Error(`Rotina: ${campo} deve ser HH:MM, veio "${hhmm}".`)
  return Number(partes[1]) * 60 + Number(partes[2])
}

// Horário de relógio antes de acordar pertence à madrugada seguinte.
const depoisDe = (acordar: number, minutos: number) => (minutos < acordar ? minutos + DIA : minutos)

const em15 = (minutos: number) => Math.round(minutos / 15) * 15

function formatar(minutos: number): string {
  const m = minutos % DIA
  const dois = (n: number) => String(n).padStart(2, "0")
  return `${dois(Math.floor(m / 60))}:${dois(m % 60)}`
}

// Os horários das refeições de um dia sem treino, já em ordem.
function propor(n: RefeicoesPorDia, acordar: number, dormir: number): readonly Horario[] {
  const comCeia = n >= 5
  const cafe = em15(acordar + 30)
  const jantar = em15(dormir - (comCeia ? 180 : 150))
  // Almoço às 12:30, a 3 h do café e 4 h do jantar, no mínimo.
  const almoco = em15(Math.min(Math.max(depoisDe(acordar, 12 * 60 + 30), cafe + 180), jantar - 240))
  const em = (id: IdDeSlotGerado, minutos: number): Horario => ({ id, minutos })

  return [
    em("cafe-da-manha", cafe),
    ...(n === 6 ? [em("lanche-manha", em15((cafe + almoco) / 2))] : []),
    em("almoco", almoco),
    ...(n >= 4 ? [em("lanche", em15((almoco + jantar) / 2))] : []),
    em("jantar", jantar),
    ...(comCeia ? [em("ceia", em15(dormir - 60))] : []),
  ]
}

// Em dia de treino, um lanche vira o pré-treino, uma hora antes. Se essa hora cai
// junto do café, do almoço, do jantar ou da ceia, essa refeição faz o papel e o
// dia fica como está. Com 6 refeições, muda o lanche do lado do treino.
function comPreTreino(dia: readonly Horario[], treino: number | undefined): readonly Horario[] {
  const lanches = dia.filter(h => h.id === "lanche" || h.id === "lanche-manha")
  if (lanches.length === 0) return dia

  const tarde = lanches[lanches.length - 1]
  if (treino === undefined) {
    return dia.map(h => (h === tarde ? { id: "pre-treino", minutos: h.minutos } : h))
  }

  const pre = em15(treino - 60)
  if (dia.some(h => !lanches.includes(h) && Math.abs(h.minutos - pre) < 60)) return dia

  const almoco = dia.find(h => h.id === "almoco")!
  const sai = pre < almoco.minutos ? lanches[0] : tarde
  return dia.map(h => (h === sai ? { id: "pre-treino", minutos: pre } : h))
}

function opcoesDoTipo(tipo: TipoDeRefeicao, comRestricao: boolean): readonly string[] {
  return BANCO_REFEICOES
    .filter(e => e.tipos.includes(tipo) && (comRestricao || !e.so_com_restricao))
    .map(e => e.opcao.id)
}

export function criarMolde(rotina?: RotinaInformada): readonly Molde[] {
  if (!rotina) return MOLDES_PADRAO

  const n = rotina.refeicoes_por_dia
  if (![3, 4, 5, 6].includes(n)) throw new Error(`Rotina: de 3 a 6 refeições por dia, veio ${n}.`)

  const acordar = minutosDe(rotina.acordar, "acordar")
  const dormir = depoisDe(acordar, minutosDe(rotina.dormir, "dormir"))
  if (dormir - acordar < VIGILIA_MINIMA) {
    throw new Error("Rotina: são necessárias ao menos 12 horas entre acordar e dormir.")
  }

  const comRestricao = restricoesDaRotina(rotina).length > 0
  const livres = slotsLivres(rotina)
  const semTreino = propor(n, acordar, dormir)

  const slotsDe = (dia: DiaDaSemana): readonly SlotDoMolde[] => {
    let horarios = semTreino
    if (rotina.dias_treino.includes(dia)) {
      const informado = rotina.horario_treino?.[dia]
      let treino: number | undefined
      if (informado !== undefined) {
        treino = depoisDe(acordar, minutosDe(informado, `treino de ${dia}`))
        if (treino >= dormir) throw new Error(`Rotina: o treino de ${dia} está fora do horário acordado.`)
      }
      horarios = comPreTreino(semTreino, treino)
    }

    return horarios
      .map(({ id, minutos }) => {
        const editado = rotina.horarios?.[id]
        return { id, minutos: editado === undefined ? minutos : depoisDe(acordar, minutosDe(editado, id)) }
      })
      .sort((a, b) => a.minutos - b.minutos)
      .map(({ id, minutos }) => ({
        id,
        tipo: TIPOS[id],
        nome: NOMES[id],
        horario: formatar(minutos),
        // Fixa: é a única Opção do slot, e o Motor ajusta as outras Refeições do dia.
        opcoes: livres.get(dia) === id
          ? ["refeicao-livre"]
          : opcoesDoTipo(TIPOS[id], comRestricao),
      }))
  }

  // Dias com os mesmos slots formam um Molde, na ordem da semana.
  const grupos = new Map<string, { dias: DiaDaSemana[]; slots: readonly SlotDoMolde[] }>()
  for (const dia of DIAS) {
    const slots = slotsDe(dia)
    const chave = JSON.stringify(slots)
    const grupo = grupos.get(chave)
    if (grupo) grupo.dias.push(dia)
    else grupos.set(chave, { dias: [dia], slots })
  }

  return [...grupos.values()].map(({ dias, slots }) => ({ id: dias.join("+"), dias, slots }))
}
