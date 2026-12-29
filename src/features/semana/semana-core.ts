// Núcleo puro da tela Semana (fase 4 da remodelagem, ADR-0022): sem React, sem
// persistência, sem relógio. Lê Planos, Registros, Atividades livres e a Rotina
// de treino e deriva o que a tela mostra.
//
// Regras decididas na auditoria da fase 4:
//   - semana: domingo a sábado da semana de hoje (a mesma da Hoje e do Calendário);
//   - Plano de um dia: o do Registro (plano_id imutável) ou o vigente na data
//     (ADR-0015); dia sem Plano não tem treino nem refeições;
//   - treino planejado = dia com SessaoTreino no Plano do dia, com ao menos um
//     exercício; feito = treino_realizado === true; descanso = dia com Plano e sem
//     treino planejado (Atividade livre não muda isso — ela não altera o Plano,
//     ADR-0023). Sessão sem exercícios aparece como "sem exercícios" e não conta;
//   - dia cumprido (o ponto da faixa) = todas as refeições previstas seguidas, o
//     mesmo critério da sequência da Hoje;
//   - kcal do dia = soma das refeições previstas no Perfil do dia (a primeira
//     Opção de cada uma, como a Hoje mostra);
//   - Próximos dias = os 4 dias depois de hoje, uma linha por item; dia sem
//     treino e sem atividade é "Descanso";
//   - Semana N = semanas desde vigencia.inicio do Plano vigente (a semana do
//     início é a Semana 1).

import type {
  AtividadeLivre, Exercicio, ISODate, Plano, Refeicao, RegistroDeAderencia, RotinaDeTreino,
  StatusDeRefeicao,
} from "@/types"
import { temExercicios } from "@/dominio/sessao"
import { planoVigenteEm } from "@/dominio/vigencia"
import { diaDaSemanaDeISO } from "@/utils/data"
import { indiceDiaSemana, somarDias } from "@/features/calendario/calendario-core"
import { proporcaoRefeicoesSeguidas, refeicoesPlanejadasEm } from "@/features/calendario/aderencia-core"
import { statusDaRefeicao } from "@/features/hoje/hoje-core"
import { DIA_CURTO, MES_CURTO, diasDaSemana, refeicaoAtual, resumirTreino, rotuloPorcao } from "@/features/hoje/painel-core"
import { ordenarAtividades } from "./atividade-livre-core"
import { treinoNaRotina } from "./rotina-core"

export const DIAS_PROXIMOS = 4

export interface ContextoSemana {
  readonly hoje: ISODate
  readonly planos: readonly Plano[]
  readonly registros: readonly RegistroDeAderencia[]
  readonly atividades: readonly AtividadeLivre[]
  readonly exercicios: ReadonlyMap<string, Exercicio>
  readonly rotina: RotinaDeTreino | undefined
}

export type Momento = "passado" | "hoje" | "futuro"

export interface TreinoPlanejado {
  /** "Peito e tríceps" — os grupos principais ou, com peito, costas e pernas, "Corpo inteiro". */
  readonly nome: string
  readonly totalSeries: number
  /** Da Rotina de treino; null quando a Rotina não define o dia. */
  readonly horario: string | null
  readonly duracao_min: number | null
  /** O que falta na sessão; ausente = nada. Sessão vazia não conta como treino planejado. */
  readonly falta?: FaltaNoTreino
}

/** sem-exercicios: sessão vazia. indisponiveis: o app não conhece nenhum exercício dela (ADR-0031). */
export type FaltaNoTreino = "sem-exercicios" | "indisponiveis"

export const TEXTO_DA_FALTA: Record<FaltaNoTreino, string> = {
  "sem-exercicios": "sem exercícios",
  indisponiveis: "exercícios indisponíveis",
}

export interface DiaPlanejado {
  readonly data: ISODate
  readonly momento: Momento
  readonly plano: Plano | null
  readonly registro: RegistroDeAderencia | null
  readonly treino: TreinoPlanejado | null
  /** Treino do dia marcado como feito. */
  readonly treinoFeito: boolean
  /** Todas as refeições previstas com Seguiu. */
  readonly cumprido: boolean
  readonly atividades: readonly AtividadeLivre[]
  /** Soma das refeições previstas; null sem Plano. */
  readonly kcalPrevistas: number | null
  readonly refeicoes: readonly Refeicao[]
}

// ─── Datas ────────────────────────────────────────────────────────────────────

function momentoDe(data: ISODate, hoje: ISODate): Momento {
  return data < hoje ? "passado" : data === hoje ? "hoje" : "futuro"
}

function diasEntre(de: ISODate, ate: ISODate): number {
  const utc = (s: ISODate) => {
    const [a, m, d] = s.split("-").map(Number)
    return Date.UTC(a, m - 1, d)
  }
  return Math.round((utc(ate) - utc(de)) / 86_400_000)
}

const domingoDe = (data: ISODate) => somarDias(data, -indiceDiaSemana(data))

// Semana 1 é a semana (domingo a sábado) que contém o início do Plano.
export function numeroDaSemana(plano: Plano, data: ISODate): number {
  return Math.floor(diasEntre(domingoDe(plano.vigencia.inicio), domingoDe(data)) / 7) + 1
}

// "7 – 13 dez"; atravessando o mês, "28 jun – 4 jul"; o ano, "28 dez 2026 – 3 jan 2027".
export function formatarIntervalo(de: ISODate, ate: ISODate): string {
  const [a1, m1, d1] = de.split("-").map(Number)
  const [a2, m2, d2] = ate.split("-").map(Number)
  if (a1 !== a2) return `${d1} ${MES_CURTO[m1 - 1]} ${a1} – ${d2} ${MES_CURTO[m2 - 1]} ${a2}`
  if (m1 !== m2) return `${d1} ${MES_CURTO[m1 - 1]} – ${d2} ${MES_CURTO[m2 - 1]}`
  return `${d1} – ${d2} ${MES_CURTO[m2 - 1]}`
}

// "Qui · 11 dez".
export function formatarDiaCurto(data: ISODate): string {
  const [, mes, dia] = data.split("-").map(Number)
  return `${DIA_CURTO[indiceDiaSemana(data)]} · ${dia} ${MES_CURTO[mes - 1]}`
}

const NOME_DIA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"] as const

// "quinta-feira, 11 de dez" — para rótulos de leitor de tela.
export function formatarDiaLongo(data: ISODate): string {
  const [, mes, dia] = data.split("-").map(Number)
  return `${NOME_DIA[indiceDiaSemana(data)]}, ${dia} de ${MES_CURTO[mes - 1]}`
}

// ─── Um dia ─────────────────────────────────────────────────────────────────

export function planoDoDia(
  data: ISODate,
  registro: RegistroDeAderencia | null,
  planos: readonly Plano[],
): Plano | null {
  if (registro) return planos.find((p) => p.id === registro.plano_id) ?? null
  return planoVigenteEm(planos, data)
}

export function kcalPrevistas(refeicoes: readonly Refeicao[]): number {
  return refeicoes.reduce((soma, r) => soma + (r.opcoes[0]?.macros.kcal ?? 0), 0)
}

export function planejarDia(data: ISODate, ctx: ContextoSemana): DiaPlanejado {
  const registro = ctx.registros.find((r) => r.data === data) ?? null
  const plano = planoDoDia(data, registro, ctx.planos)
  const dia = diaDaSemanaDeISO(data)

  const sessao = plano?.sessoes_treino.find((s) => s.dia_da_semana === dia) ?? null
  let treino: TreinoPlanejado | null = null
  if (sessao) {
    const resumo = resumirTreino(sessao, ctx.exercicios)
    const naRotina = treinoNaRotina(ctx.rotina, dia)
    treino = resumo.semExercicios
      ? { nome: "", totalSeries: 0, horario: null, duracao_min: null, falta: "sem-exercicios" }
      : {
          nome: resumo.nome,
          totalSeries: resumo.totalSeries,
          horario: naRotina?.horario ?? null,
          duracao_min: naRotina?.duracao_min ?? null,
          ...(resumo.exercicios.length === 0 && { falta: "indisponiveis" as const }),
        }
  }

  const refeicoes = plano ? [...refeicoesPlanejadasEm(plano, data)].sort((a, b) => a.horario.localeCompare(b.horario)) : []
  const cumprido = !!registro && proporcaoRefeicoesSeguidas(registro, plano) === 1

  return {
    data,
    momento: momentoDe(data, ctx.hoje),
    plano,
    registro,
    treino,
    treinoFeito: temExercicios(sessao) && registro?.treino_realizado === true,
    cumprido,
    atividades: ordenarAtividades(ctx.atividades.filter((a) => a.data === data)),
    kcalPrevistas: plano ? kcalPrevistas(refeicoes) : null,
    refeicoes,
  }
}

/** O dia tem treino a fazer: sessão com exercícios (o que a contagem usa). */
export function temTreinoNoDia(dia: DiaPlanejado): boolean {
  return dia.treino !== null && dia.treino.falta !== "sem-exercicios"
}

// ─── A semana ─────────────────────────────────────────────────────────────────

export function planejarSemana(ctx: ContextoSemana): DiaPlanejado[] {
  return diasDaSemana(ctx.hoje).map((data) => planejarDia(data, ctx))
}

export interface ResumoSemana {
  readonly treinosFeitos: number
  readonly treinosPlanejados: number
  readonly atividades: number
  readonly descansos: number
}

export function resumirSemanaPlanejada(dias: readonly DiaPlanejado[]): ResumoSemana {
  return {
    treinosFeitos: dias.filter((d) => d.treinoFeito).length,
    treinosPlanejados: dias.filter(temTreinoNoDia).length,
    atividades: dias.reduce((n, d) => n + d.atividades.length, 0),
    descansos: dias.filter((d) => d.plano && !temTreinoNoDia(d)).length,
  }
}

// Todos os dias até hoje (com Plano) cumpridos. Hoje em andamento conta como
// não cumprido até completar — a arte "cumprido" do Hero é um fecho, não uma
// promessa.
export function semanaCumprida(dias: readonly DiaPlanejado[]): boolean {
  const ate = dias.filter((d) => d.momento !== "futuro" && d.plano)
  return ate.length > 0 && ate.every((d) => d.cumprido)
}

// ─── Próximos dias ────────────────────────────────────────────────────────────

export type ItemProximo =
  | { readonly tipo: "treino"; readonly treino: TreinoPlanejado }
  | { readonly tipo: "livre"; readonly atividade: AtividadeLivre }
  | { readonly tipo: "descanso" }

export interface ProximoDia {
  readonly data: ISODate
  readonly itens: readonly ItemProximo[]
}

// Itens em ordem de horário. O treino sem horário (Rotina não definida) vai
// "antes" em Próximos dias (é o compromisso do Plano naquele dia) e "depois" na
// lista do dia (que é uma linha do tempo de refeições).
function ordenarItens<T extends { horario: string | null }>(itens: T[], semHorario: "antes" | "depois"): T[] {
  const sem = semHorario === "antes" ? -1 : 1
  return itens.sort((a, b) => {
    if (a.horario === b.horario) return 0
    if (a.horario === null) return sem
    if (b.horario === null) return -sem
    return a.horario.localeCompare(b.horario)
  })
}

export function proximosDias(ctx: ContextoSemana, n = DIAS_PROXIMOS): ProximoDia[] {
  return Array.from({ length: n }, (_, i) => {
    const dia = planejarDia(somarDias(ctx.hoje, i + 1), ctx)
    const comHorario: { horario: string | null; item: ItemProximo }[] = dia.atividades.map((atividade) => ({
      horario: atividade.horario,
      item: { tipo: "livre", atividade },
    }))
    if (dia.treino) comHorario.push({ horario: dia.treino.horario, item: { tipo: "treino", treino: dia.treino } })
    const itens = ordenarItens(comHorario, "antes").map((x) => x.item)
    return { data: dia.data, itens: itens.length > 0 ? itens : [{ tipo: "descanso" }] }
  })
}

// ─── Lista do dia ─────────────────────────────────────────────────────────────

export type ItemDoDia =
  | {
      readonly tipo: "refeicao"
      readonly horario: string
      readonly refeicao: Refeicao
      readonly kcal: number | null
      readonly porcao: string | null
      readonly status: StatusDeRefeicao | null
      /** A refeição de agora (só hoje). */
      readonly atual: boolean
    }
  | { readonly tipo: "treino"; readonly horario: string | null; readonly treino: TreinoPlanejado; readonly feito: boolean }
  | { readonly tipo: "livre"; readonly horario: string; readonly atividade: AtividadeLivre }

// Refeições, treino e atividades do dia em ordem de horário. `hora` ("HH:MM")
// só vale para hoje: marca a refeição atual com a mesma regra da Hoje.
export function itensDoDia(dia: DiaPlanejado, hora: string | null): ItemDoDia[] {
  const registro = dia.registro
  // Sem Registro hoje, nada foi marcado: a regra da Hoje sobre um Registro vazio.
  const vazio = { registros_refeicao: [] } as unknown as RegistroDeAderencia
  const atual = dia.momento === "hoje" && hora ? refeicaoAtual(dia.refeicoes, registro ?? vazio, hora) : null

  const itens: ItemDoDia[] = dia.refeicoes.map((refeicao) => ({
    tipo: "refeicao",
    horario: refeicao.horario,
    refeicao,
    kcal: refeicao.opcoes[0]?.macros.kcal ?? null,
    porcao: rotuloPorcao(refeicao.opcoes[0]),
    status: registro ? statusDaRefeicao(registro, refeicao.id) : null,
    atual: refeicao.id === atual?.id,
  }))
  if (dia.treino) itens.push({ tipo: "treino", horario: dia.treino.horario, treino: dia.treino, feito: dia.treinoFeito })
  for (const atividade of dia.atividades) itens.push({ tipo: "livre", horario: atividade.horario, atividade })
  return ordenarItens(itens, "depois")
}

// "24 séries · 55 min" (sem duração: "24 séries"); sem exercício a mostrar, só a
// duração, se houver.
export function detalheDoTreino(treino: TreinoPlanejado): string {
  if (treino.falta) return treino.duracao_min ? `${treino.duracao_min} min` : ""
  const series = `${treino.totalSeries} ${treino.totalSeries === 1 ? "série" : "séries"}`
  return treino.duracao_min ? `${series} · ${treino.duracao_min} min` : series
}

// "Treino · Peito e tríceps" (sem letra: decisão D9 da fase 4); sessão vazia,
// "Treino · sem exercícios"; com todos desconhecidos, "Treino · exercícios indisponíveis".
export function tituloDoTreino(treino: TreinoPlanejado): string {
  if (treino.falta) return `Treino · ${TEXTO_DA_FALTA[treino.falta]}`
  return treino.nome ? `Treino · ${treino.nome}` : "Treino"
}
