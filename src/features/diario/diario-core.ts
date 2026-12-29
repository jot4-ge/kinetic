// Diário (fase 6b, ADR-0025) — núcleo puro, sem React nem persistência.
//
// O Diário é uma VISÃO de leitura: para cada dia, junta o que já existe — o
// Registro de Aderência (refeições, treino, água), as Atividades livres, o
// jiu-jítsu de Registro antigo (atividadesDoDia, ADR-0024) e a pesagem do dia
// (no máximo uma, ADR-0018). A página lê por período, um mês por vez, e esta
// função agrupa por data com Map numa só passada: nenhuma consulta por dia.
//
// Regras (auditoria da 6b, aprovada):
// - Ordem: do dia mais recente ao mais antigo, agrupado por mês. Dias futuros
//   e anteriores ao início da jornada (ou da era filtrada) não aparecem.
// - % do dia = aderência de refeições (aderencia-core), a mesma do Calendário
//   e do Progresso; o anel do dia mostra os três pilares (anel-do-dia-core).
// - Atividade livre e peso são só informação: não mudam nada no dia.
// - Dia sem Registro: "sem registro", sem %; três ou mais seguidos (sem
//   atividade nem peso, no mesmo mês e na mesma era) viram uma linha só. Hoje
//   nunca é agrupado.
// - Era: a do Registro (plano_id) ou, sem Registro, a vigente na data. Quando
//   ela muda entre um dia e o anterior, um separador antes da era mais antiga.

import type {
  AtividadeLivre, DiaDaSemana, Exercicio, ISODate, ObjetivoDePlano, Plano, PlanoId, RegistroDeAderencia, RegistroDePeso,
  RotinaDeTreino,
} from "@/types"
import { temExercicios } from "@/dominio/sessao"
import { diaDaSemanaDeISO } from "@/utils/data"
import { somarDias, primeiroDia, ultimoDia } from "@/features/calendario/calendario-core"
import { proporcaoRefeicoesSeguidas, refeicoesPlanejadasEm, resumirMes } from "@/features/calendario/aderencia-core"
import { statusDaRefeicao } from "@/features/hoje/hoje-core"
import { anelDoDia, type AnelDoDia } from "@/features/calendario/anel-do-dia-core"
import { ROTULO_JJ_ANTERIOR, atividadesDoDia, type AtividadeDoDia } from "@/features/hoje/atividades-do-dia-core"
import { DIA_CURTO, MES_CURTO, gruposDoTreino } from "@/features/hoje/painel-core"
import { rotuloDaAtividade } from "@/features/semana/atividade-livre-core"
import { planoDoDia } from "@/features/semana/semana-core"
import { numerarEras, ordenarPlanosRecentesPrimeiro, fimExibidoDaEra } from "@/features/historico/historico-core"
import { formatarDataSemAnoAtual, inicioDaJornada } from "@/features/perfil/perfil-core"

// ─── Meses ──────────────────────────────────────────────────────────────────

/** "2026-11" — a chave de um mês (também o valor de ?mes= no Calendário). */
export type ChaveMes = string

export function chaveDoMes(data: ISODate): ChaveMes {
  return data.slice(0, 7)
}

export function partesDaChave(chave: ChaveMes): { ano: number; mes: number } {
  const [ano, mes] = chave.split("-").map(Number)
  return { ano, mes }
}

export function mesAnteriorDaChave(chave: ChaveMes): ChaveMes {
  const { ano, mes } = partesDaChave(chave)
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, "0")}`
}

/** "2026-11" válido (mês 1–12), ou null. */
export function lerChaveMes(texto: unknown): ChaveMes | null {
  if (typeof texto !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(texto)) return null
  return texto
}

/** O intervalo de datas do mês, limitado a [de, ate]. null se não se cruzam. */
export function intervaloDoMes(chave: ChaveMes, de: ISODate, ate: ISODate): { de: ISODate; ate: ISODate } | null {
  const { ano, mes } = partesDaChave(chave)
  const inicio = primeiroDia(ano, mes) > de ? primeiroDia(ano, mes) : de
  const fim = ultimoDia(ano, mes) < ate ? ultimoDia(ano, mes) : ate
  return inicio <= fim ? { de: inicio, ate: fim } : null
}

// ─── Alcance: jornada inteira ou uma era ────────────────────────────────────

export interface AlcanceDoDiario {
  /** Primeiro dia que aparece (início da jornada ou da era). */
  readonly de: ISODate
  /** Último dia que aparece (hoje, ou o fim exibido da era). */
  readonly ate: ISODate
  /** A era filtrada (?era=), ou null para o Diário inteiro. */
  readonly era: EraDoFiltro | null
}

export interface EraDoFiltro {
  readonly planoId: PlanoId
  readonly numero: number
  readonly objetivo: ObjetivoDePlano
  readonly inicio: ISODate
  /** Fim exibido (véspera da era seguinte); null = era atual. */
  readonly fim: ISODate | null
}

/**
 * O que o Diário mostra. Sem Plano nenhum: null (Diário vazio). `eraId`
 * desconhecido vale o Diário inteiro.
 */
export function alcanceDoDiario(planos: readonly Plano[], hoje: ISODate, eraId: string | null): AlcanceDoDiario | null {
  const inicio = inicioDaJornada(planos)
  if (inicio === null || inicio > hoje) return null
  const plano = eraId ? planos.find((p) => p.id === eraId) : undefined
  if (!plano) return { de: inicio, ate: hoje, era: null }
  const numero = numeroDasEras(planos).get(plano.id) ?? 1
  const fim = fimExibidoDaEra(plano, planos)
  return {
    de: plano.vigencia.inicio,
    ate: fim !== null && fim < hoje ? fim : hoje,
    era: { planoId: plano.id, numero, objetivo: plano.objetivo, inicio: plano.vigencia.inicio, fim },
  }
}

function numeroDasEras(planos: readonly Plano[]): Map<PlanoId, number> {
  return new Map(numerarEras(ordenarPlanosRecentesPrimeiro(planos), () => 0).map((e) => [e.plano.id, e.numero]))
}

// ─── Montagem ───────────────────────────────────────────────────────────────

export interface FontesDoDiario {
  readonly hoje: ISODate
  readonly planos: readonly Plano[]
  readonly registros: readonly RegistroDeAderencia[]
  readonly atividades: readonly AtividadeLivre[]
  readonly pesos: readonly RegistroDePeso[]
  /** Banco de exercícios (lido uma vez), para o grupo muscular do treino. */
  readonly exercicios: ReadonlyMap<string, Exercicio>
  /** Horário do treino de hoje ("às 18:30"), se a Rotina tiver. */
  readonly rotina?: RotinaDeTreino
}

export interface DiaDoDiario {
  readonly tipo: "dia"
  readonly data: ISODate
  readonly hoje: boolean
  readonly temRegistro: boolean
  readonly anel: AnelDoDia
  /** % de refeições seguidas; null sem Registro ou sem refeição prevista. */
  readonly aderenciaPct: number | null
  readonly refeicoesSeguidas: number
  readonly refeicoesPrevistas: number
  /** "Treino · Peito feito", "Treino feito", "Descanso"…; até dois grupos
   *  e "+N" ("Treino · Quadríceps, isquiotibiais +3 feito"); null sem Plano. */
  readonly treino: string | null
  /** O mesmo, com todos os grupos (para o leitor de tela). */
  readonly treinoCompleto: string | null
  readonly atividades: readonly AtividadeDoDia[]
  readonly pesoKg: number | null
  /** Número da era a que o dia pertence; null sem Plano. */
  readonly numeroEra: number | null
  /** O dia é o primeiro da sua era ("início da era 2"). */
  readonly inicioDeEra: boolean
}

export interface DiasSemRegistro {
  readonly tipo: "sem-registro"
  /** O mais antigo e o mais recente da sequência. */
  readonly de: ISODate
  readonly ate: ISODate
  readonly dias: number
}

export type LinhaDoDiario = DiaDoDiario | DiasSemRegistro

export interface SeparadorDeEra {
  readonly tipo: "era"
  readonly numero: number
  readonly objetivo: ObjetivoDePlano
  readonly inicio: ISODate
  /** Fim exibido; null para a era atual. */
  readonly fim: ISODate | null
}

/** Um mês: blocos de linhas, com o separador de era entre eles quando muda. */
export type BlocoDoMes = { readonly tipo: "linhas"; readonly linhas: readonly LinhaDoDiario[] } | SeparadorDeEra

export interface MesDoDiario {
  readonly chave: ChaveMes
  readonly blocos: readonly BlocoDoMes[]
}

/** Sequências sem Registro a partir deste tamanho viram uma linha só. */
export const AGRUPAR_SEM_REGISTRO = 3

/**
 * Monta os meses do Diário entre `de` e `ate` (inclusive), do mais recente ao
 * mais antigo. As fontes podem trazer dados fora do intervalo: são filtradas.
 */
export function montarDiario(fontes: FontesDoDiario, de: ISODate, ate: ISODate): MesDoDiario[] {
  const ultimo = ate < fontes.hoje ? ate : fontes.hoje
  if (de > ultimo) return []

  const registros = new Map(fontes.registros.map((r) => [r.data, r]))
  const pesos = new Map(fontes.pesos.map((p) => [p.data, p.peso_kg]))
  const atividadesPorData = new Map<ISODate, AtividadeLivre[]>()
  for (const a of fontes.atividades) {
    const lista = atividadesPorData.get(a.data)
    if (lista) lista.push(a)
    else atividadesPorData.set(a.data, [a])
  }
  const eras = numeroDasEras(fontes.planos)
  const planosPorId = new Map(fontes.planos.map((p) => [p.id, p]))

  const meses: MesDoDiario[] = []
  let mesAtual: { chave: ChaveMes; blocos: BlocoDoMes[]; linhas: LinhaDoDiario[] } | null = null
  let eraAnterior: number | null = null
  let vazios: DiaDoDiario[] = []

  const descarregarVazios = () => {
    if (!mesAtual || vazios.length === 0) return
    if (vazios.length >= AGRUPAR_SEM_REGISTRO) {
      mesAtual.linhas.push({ tipo: "sem-registro", de: vazios[vazios.length - 1].data, ate: vazios[0].data, dias: vazios.length })
    } else {
      mesAtual.linhas.push(...vazios)
    }
    vazios = []
  }
  const fecharLinhas = () => {
    descarregarVazios()
    if (mesAtual && mesAtual.linhas.length > 0) {
      mesAtual.blocos.push({ tipo: "linhas", linhas: mesAtual.linhas })
      mesAtual.linhas = []
    }
  }
  const fecharMes = () => {
    fecharLinhas()
    if (mesAtual) meses.push({ chave: mesAtual.chave, blocos: mesAtual.blocos })
  }

  for (let data = ultimo; data >= de; data = somarDias(data, -1)) {
    const chave = chaveDoMes(data)
    if (!mesAtual || mesAtual.chave !== chave) {
      fecharMes()
      mesAtual = { chave, blocos: [], linhas: [] }
    }

    const dia = montarDia(data, fontes, registros.get(data) ?? null, atividadesPorData.get(data) ?? [], pesos.get(data) ?? null, eras)

    // Troca de era (do mais recente para o mais antigo): separador antes dos
    // dias da era mais antiga.
    if (eraAnterior !== null && dia.numeroEra !== null && dia.numeroEra !== eraAnterior) {
      fecharLinhas()
      const plano = planoDoDia(data, registros.get(data) ?? null, fontes.planos)
      if (plano) {
        mesAtual.blocos.push({
          tipo: "era",
          numero: dia.numeroEra,
          objetivo: plano.objetivo,
          inicio: plano.vigencia.inicio,
          fim: fimExibidoDaEra(planosPorId.get(plano.id) ?? plano, fontes.planos),
        })
      }
    }
    if (dia.numeroEra !== null) eraAnterior = dia.numeroEra

    const vazio = !dia.temRegistro && !dia.hoje && dia.atividades.length === 0 && dia.pesoKg === null
    if (vazio) vazios.push(dia)
    else {
      descarregarVazios()
      mesAtual.linhas.push(dia)
    }
  }
  fecharMes()
  return meses
}

/**
 * Um dia avulso, como o Diário o monta (o Calendário v2 usa para o nome
 * acessível de cada célula). As fontes podem trazer só o mês do dia.
 */
export function diaDoDiario(data: ISODate, fontes: FontesDoDiario): DiaDoDiario {
  const registro = fontes.registros.find((r) => r.data === data) ?? null
  const atividades = fontes.atividades.filter((a) => a.data === data)
  const peso = fontes.pesos.find((p) => p.data === data)?.peso_kg ?? null
  return montarDia(data, fontes, registro, atividades, peso, numeroDasEras(fontes.planos))
}

function montarDia(
  data: ISODate,
  fontes: FontesDoDiario,
  registro: RegistroDeAderencia | null,
  atividades: readonly AtividadeLivre[],
  pesoKg: number | null,
  eras: ReadonlyMap<PlanoId, number>,
): DiaDoDiario {
  const plano = planoDoDia(data, registro, fontes.planos)
  const previstas = plano ? refeicoesPlanejadasEm(plano, data) : []
  const seguidas = registro ? previstas.filter((r) => statusDaRefeicao(registro, r.id) === "Seguiu").length : 0
  const proporcao = registro && plano ? proporcaoRefeicoesSeguidas(registro, plano) : null
  return {
    tipo: "dia",
    data,
    hoje: data === fontes.hoje,
    temRegistro: registro !== null,
    anel: anelDoDia(data, registro, fontes.planos, fontes.hoje),
    aderenciaPct: proporcao === null ? null : Math.round(proporcao * 100),
    refeicoesSeguidas: seguidas,
    refeicoesPrevistas: previstas.length,
    treino: plano ? textoDoTreino(data, plano, registro, fontes) : null,
    treinoCompleto: plano ? textoDoTreino(data, plano, registro, fontes, { completo: true }) : null,
    atividades: atividadesDoDia(data, atividades, registro),
    pesoKg,
    numeroEra: plano ? (eras.get(plano.id) ?? null) : null,
    inicioDeEra: plano !== null && plano.vigencia.inicio === data,
  }
}

// "Treino · Peito feito" / "Treino · Peito não feito" / hoje, pendente,
// "Treino · Peito às 18:30"; sem grupo conhecido (exercício fora do banco),
// "Treino feito". Sem Sessão no dia da semana: "Descanso"; com a Sessão vazia,
// "Sem exercícios". Até dois grupos na tela ("Quadríceps, isquiotibiais +3");
// `completo` lista todos (o texto do leitor de tela).
export function textoDoTreino(
  data: ISODate,
  plano: Plano,
  registro: RegistroDeAderencia | null,
  fontes: Pick<FontesDoDiario, "hoje" | "exercicios" | "rotina">,
  { completo = false }: { completo?: boolean } = {},
): string {
  const dia = diaDaSemanaDeISO(data)
  const sessao = plano.sessoes_treino.find((s) => s.dia_da_semana === dia)
  if (!sessao) return "Descanso"
  if (!temExercicios(sessao)) return "Sem exercícios"
  const grupos = gruposDoTreino(sessao, fontes.exercicios)
  const nome = grupos.length > 0 ? `Treino · ${completo ? listarTodos(grupos) : listarAteDois(grupos)}` : "Treino"
  if (registro?.treino_realizado === true) return `${nome} feito`
  if (data === fontes.hoje) {
    const horario = horarioDaRotina(fontes.rotina, dia)
    return horario ? `${nome} às ${horario}` : nome
  }
  return `${nome} não feito`
}

/** Limite de grupos na linha do Diário; o resto vira "+N". */
export const GRUPOS_NA_LINHA = 2

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

// "Peito"; "Costas e bíceps"; "Peito, tríceps e ombros".
function listarTodos(grupos: readonly string[]): string {
  const texto = grupos.length === 1 ? grupos[0] : `${grupos.slice(0, -1).join(", ")} e ${grupos[grupos.length - 1]}`
  return maiuscula(texto)
}

// Até dois grupos: "Peito"; "Costas e bíceps"; com mais, "Quadríceps, isquiotibiais +3".
function listarAteDois(grupos: readonly string[]): string {
  if (grupos.length <= GRUPOS_NA_LINHA) return listarTodos(grupos)
  return `${maiuscula(grupos.slice(0, GRUPOS_NA_LINHA).join(", "))} +${grupos.length - GRUPOS_NA_LINHA}`
}

function horarioDaRotina(rotina: RotinaDeTreino | undefined, dia: DiaDaSemana): string | null {
  return rotina?.treinos.find((t) => t.dia_da_semana === dia)?.horario ?? null
}

// ─── Resumo do mês (PC: Hero e coluna lateral) ──────────────────────────────

export interface ResumoDoMesDiario {
  readonly diasRegistrados: number
  readonly aderenciaPct: number | null
  /** Diferença em pontos para o mês anterior; null sem os dois valores. */
  readonly deltaPts: number | null
  readonly treinosFeitos: number
  readonly treinosPlanejados: number
  readonly atividades: number
  /** Última pesagem do mês menos a primeira; null com menos de duas. */
  readonly variacaoPesoKg: number | null
}

/**
 * Resumo de um mês (até hoje). As fontes devem cobrir o mês e o anterior (para
 * a diferença de aderência). Reusa resumirMes (aderência média dos dias com
 * Registro) sem alterá-lo.
 */
export function resumirMesDoDiario(chave: ChaveMes, fontes: FontesDoDiario): ResumoDoMesDiario {
  const { ano, mes } = partesDaChave(chave)
  const planosPorId = new Map(fontes.planos.map((p) => [p.id, p]))
  const planoDoRegistro = (r: RegistroDeAderencia) => planosPorId.get(r.plano_id) ?? null
  const atual = resumirMes(fontes.registros, planoDoRegistro, ano, mes, fontes.hoje)
  const anterior = partesDaChave(mesAnteriorDaChave(chave))
  const doAnterior = resumirMes(fontes.registros, planoDoRegistro, anterior.ano, anterior.mes, fontes.hoje)

  const registros = new Map(fontes.registros.map((r) => [r.data, r]))
  let planejados = 0
  let feitos = 0
  const fim = ultimoDia(ano, mes) < fontes.hoje ? ultimoDia(ano, mes) : fontes.hoje
  for (let data = primeiroDia(ano, mes); data <= fim; data = somarDias(data, 1)) {
    const registro = registros.get(data) ?? null
    const anel = anelDoDia(data, registro, fontes.planos, fontes.hoje)
    if (anel.treino === null) continue
    planejados++
    if (anel.treino) feitos++
  }

  const doMes = (d: ISODate) => chaveDoMes(d) === chave && d <= fontes.hoje
  const pesos = fontes.pesos.filter((p) => doMes(p.data)).sort((a, b) => a.data.localeCompare(b.data))
  const variacao = pesos.length >= 2 ? Math.round((pesos[pesos.length - 1].peso_kg - pesos[0].peso_kg) * 10) / 10 : null

  return {
    diasRegistrados: atual.diasRegistrados,
    aderenciaPct: atual.aderenciaMediaPct,
    deltaPts: atual.aderenciaMediaPct !== null && doAnterior.aderenciaMediaPct !== null
      ? atual.aderenciaMediaPct - doAnterior.aderenciaMediaPct
      : null,
    treinosFeitos: feitos,
    treinosPlanejados: planejados,
    atividades: fontes.atividades.filter((a) => doMes(a.data)).length,
    variacaoPesoKg: variacao,
  }
}

// Exportado para os testes e a página (rótulo do mês: "Dezembro").
export const MES_LONGO = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
] as const

export function nomeDoMes(chave: ChaveMes): string {
  return MES_LONGO[partesDaChave(chave).mes - 1]
}


// ─── Textos (a tela só desenha) ─────────────────────────────────────────────

/** "Qua 9 dez" */
export function tituloDoDia(data: ISODate): string {
  const [, m, d] = data.split("-").map(Number)
  return `${DIA_CURTO[indiceDoDia(data)]} ${d} ${MES_CURTO[m - 1]}`
}

/** "14–20 out" (a sequência agrupada nunca atravessa o mês). */
export function tituloDoIntervalo(de: ISODate, ate: ISODate): string {
  const [, m, d1] = de.split("-").map(Number)
  const d2 = Number(ate.slice(8))
  return `${d1}–${d2} ${MES_CURTO[m - 1]}`
}

/** "dez 2026" (o eyebrow do celular; o Hero põe em caixa alta). */
export function mesAbreviado(chave: ChaveMes): string {
  const { ano, mes } = partesDaChave(chave)
  return `${MES_CURTO[mes - 1]} ${ano}`
}

/** "Dezembro 2026" */
export function mesPorExtenso(chave: ChaveMes): string {
  return `${nomeDoMes(chave)} ${partesDaChave(chave).ano}`
}

// O nome acessível do anel: "Dia 9: refeições 5 de 5, treino feito, água
// 80%"; hoje, "Dia 11, hoje: …"; passado sem Registro, "Dia 10: sem registro".
export function descreverDia(dia: DiaDoDiario): string {
  const numero = Number(dia.data.slice(8))
  const cabeca = dia.hoje ? `Dia ${numero}, hoje` : `Dia ${numero}`
  const metas = descreverMetas(dia)
  return metas ? `${cabeca}: ${metas}` : cabeca
}

/** "refeições 5 de 5, treino feito, água 80%"; passado sem Registro, "sem registro". */
export function descreverMetas(dia: DiaDoDiario): string {
  if (!dia.temRegistro && !dia.hoje) return "sem registro"
  const partes: string[] = []
  if (dia.refeicoesPrevistas > 0) partes.push(`refeições ${dia.refeicoesSeguidas} de ${dia.refeicoesPrevistas}`)
  if (dia.anel.treino === true) partes.push("treino feito")
  else if (dia.anel.treino === false) partes.push(dia.hoje ? "treino pendente" : "treino não feito")
  else if (dia.anel.temPlano) partes.push(dia.anel.semExercicios ? "sem exercícios" : "descanso")
  if (dia.anel.agua !== null) partes.push(`água ${Math.round(dia.anel.agua * 100)}%`)
  return partes.join(", ")
}

/** "De 14 a 20 de out: sem registros" */
export function descreverSemRegistro(linha: DiasSemRegistro): string {
  const [, m, d1] = linha.de.split("-").map(Number)
  return `De ${d1} a ${Number(linha.ate.slice(8))} de ${MES_CURTO[m - 1]}: sem registros`
}

/** "Jiu-jítsu · 20:00 · 90 min", ou "Jiu-jítsu · registro anterior". */
export function textoDaAtividade(item: AtividadeDoDia): string {
  if (item.tipo === "jj-anterior") return ROTULO_JJ_ANTERIOR
  const a = item.atividade
  return `${rotuloDaAtividade(a.atividade)} · ${a.horario} · ${a.duracao_min} min`
}

/** "6 jul – 2 nov" (era encerrada) ou "desde 3 nov" (atual); ano só se não for o de hoje. */
export function periodoDaEra(inicio: ISODate, fim: ISODate | null, hoje: ISODate): string {
  const de = formatarDataSemAnoAtual(inicio, hoje)
  return fim === null ? `desde ${de}` : `${de} – ${formatarDataSemAnoAtual(fim, hoje)}`
}

function indiceDoDia(data: ISODate): number {
  return ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"].indexOf(diaDaSemanaDeISO(data))
}

// ─── O state que o Diário guarda para si ────────────────────────────────────
// Ao abrir um dia, o Calendário ou as Eras, o Diário leva no retorno o mês
// mais antigo à mostra e a data tocada; ao voltar, carrega até esse mês e
// devolve o foco à linha. Qualquer coisa fora do formato é ignorada.

export interface EstadoDoDiario {
  readonly mesAte?: ChaveMes
  readonly foco?: ISODate
}

const DATA_ISO = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export function lerEstadoDoDiario(state: unknown): EstadoDoDiario {
  if (typeof state !== "object" || state === null) return {}
  const s = state as Record<string, unknown>
  const mesAte = lerChaveMes(s.mesAte) ?? undefined
  const foco = typeof s.foco === "string" && DATA_ISO.test(s.foco) ? (s.foco as ISODate) : undefined
  return { mesAte, foco }
}
