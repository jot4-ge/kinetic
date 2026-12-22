// Tela Progresso na identidade v2 (fase 5): derivações puras do período, do
// peso, da aderência e da Constância. Sem React, sem persistência; a tela só
// desenha o que sai daqui. O registro e a edição do peso seguem em
// progresso-peso-core.ts.
//
// Regras (auditoria da fase 5, aprovada):
// - Período = os últimos N dias terminando hoje (7D, 30D, 90D, 1A = 365).
// - Média móvel = média das pesagens dos 7 dias corridos [d−6, d]; só dias com
//   pesagem entram. O valor grande é a média do último dia pesado no período;
//   a variação é a média desse dia menos a do primeiro dia pesado no período
//   (exige duas pesagens no período).
// - Aderência = regra da Hoje e da Semana: cada dia com Plano vigente até hoje
//   vale a proporção de refeições seguidas, e o dia sem Registro vale 0%.
// - Constância = sempre os últimos 28 dias, independente do seletor.

import type { ISODate, Plano, RegistroDeAderencia, RegistroDePeso } from "@/types"
import { diaDaSemanaDeISO } from "@/utils/data"
import { somarDias } from "@/features/calendario/calendario-core"
import { proporcaoRefeicoesSeguidas, refeicoesPlanejadasEm } from "@/features/calendario/aderencia-core"
import { planoDoDia } from "@/features/semana/semana-core"
import { diasEntre } from "@/features/perfil/perfil-core"
import { MES_CURTO, consumoDoDia } from "@/features/hoje/painel-core"

// ─── Período ────────────────────────────────────────────────────────────────

export type Periodo = "7D" | "30D" | "90D" | "1A"

export const PERIODOS: readonly { readonly valor: Periodo; readonly rotulo: string; readonly dias: number }[] = [
  { valor: "7D", rotulo: "7D", dias: 7 },
  { valor: "30D", rotulo: "30D", dias: 30 },
  { valor: "90D", rotulo: "90D", dias: 90 },
  { valor: "1A", rotulo: "1A", dias: 365 },
]

export const PERIODO_PADRAO: Periodo = "30D"

export interface Intervalo {
  readonly de: ISODate
  readonly ate: ISODate
  readonly dias: number
}

export function diasDoPeriodo(periodo: Periodo): number {
  return PERIODOS.find((p) => p.valor === periodo)?.dias ?? 30
}

export function intervaloDoPeriodo(hoje: ISODate, periodo: Periodo): Intervalo {
  const dias = diasDoPeriodo(periodo)
  return { de: somarDias(hoje, -(dias - 1)), ate: hoje, dias }
}

/** Os N dias imediatamente antes do intervalo, para a comparação "+N pts". */
export function intervaloAnterior({ de, dias }: Intervalo): Intervalo {
  return { de: somarDias(de, -dias), ate: somarDias(de, -1), dias }
}

/** "12 NOV – 11 DEZ"; atravessando o ano, "28 DEZ 2026 – 3 JAN 2027". O
 *  eyebrow já é caixa-alta no CSS; aqui fica em minúsculas, como no resto. */
export function formatarPeriodo({ de, ate }: Intervalo): string {
  const [a1, m1, d1] = de.split("-").map(Number)
  const [a2, m2, d2] = ate.split("-").map(Number)
  if (a1 !== a2) return `${d1} ${MES_CURTO[m1 - 1]} ${a1} – ${d2} ${MES_CURTO[m2 - 1]} ${a2}`
  return `${d1} ${MES_CURTO[m1 - 1]} – ${d2} ${MES_CURTO[m2 - 1]}`
}

export function formatarDataCurta(data: ISODate): string {
  const [, m, d] = data.split("-").map(Number)
  return `${d} ${MES_CURTO[m - 1]}`
}

// ─── Peso ───────────────────────────────────────────────────────────────────

export const JANELA_MEDIA_MOVEL = 7

/** Uma pesagem por dia (o domínio já garante); ordena por data. */
function ordenar(pesos: readonly RegistroDePeso[]): RegistroDePeso[] {
  return [...pesos].sort((a, b) => a.data.localeCompare(b.data))
}

/** Média das pesagens em [data − 6, data]; null sem pesagem na janela. */
export function mediaMovel(pesos: readonly RegistroDePeso[], data: ISODate, janela = JANELA_MEDIA_MOVEL): number | null {
  const inicio = somarDias(data, -(janela - 1))
  const dentro = pesos.filter((p) => p.data >= inicio && p.data <= data)
  if (dentro.length === 0) return null
  return dentro.reduce((s, p) => s + p.peso_kg, 0) / dentro.length
}

export interface PontoDePeso {
  readonly data: ISODate
  /** Dias desde o início do período (eixo x). */
  readonly x: number
  readonly valor: number
}

export interface PesoDoPeriodo {
  /** Pesagens do período. */
  readonly pesagens: readonly PontoDePeso[]
  /** Média móvel em cada dia pesado do período (as pesagens anteriores ao
   *  período entram na janela dos primeiros dias). */
  readonly media: readonly PontoDePeso[]
  /** Média móvel do último dia pesado do período. */
  readonly atual: number | null
  /** Média do último dia pesado − média do primeiro; null com < 2 pesagens. */
  readonly variacao: number | null
  /** Eixo x: do primeiro dia pesado (se cair depois do início) até hoje. */
  readonly dominioX: readonly [number, number]
  /** A pesagem mais recente de todas, mesmo fora do período. */
  readonly ultimaPesagem: RegistroDePeso | null
}

export function pesoDoPeriodo(pesos: readonly RegistroDePeso[], intervalo: Intervalo): PesoDoPeriodo {
  const todos = ordenar(pesos)
  const doPeriodo = todos.filter((p) => p.data >= intervalo.de && p.data <= intervalo.ate)
  const x = (data: ISODate) => diasEntre(intervalo.de, data)
  const pesagens = doPeriodo.map((p) => ({ data: p.data, x: x(p.data), valor: p.peso_kg }))
  const media = doPeriodo.map((p) => ({ data: p.data, x: x(p.data), valor: mediaMovel(todos, p.data) as number }))
  const atual = media.length > 0 ? media[media.length - 1].valor : null
  const variacao = media.length >= 2 ? media[media.length - 1].valor - media[0].valor : null
  const inicioEixo = pesagens.length > 0 ? pesagens[0].x : 0
  return {
    pesagens,
    media,
    atual,
    variacao,
    dominioX: [inicioEixo, intervalo.dias - 1],
    ultimaPesagem: todos.length > 0 ? todos[todos.length - 1] : null,
  }
}

const kg1 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function formatarPeso(kg: number): string {
  return kg1(kg)
}

/** "−0,6 kg" / "+0,4 kg" / "0,0 kg" (sinal de menos tipográfico). */
export function formatarVariacao(kg: number): string {
  const arredondado = Math.round(kg * 10) / 10
  if (arredondado === 0) return "0,0 kg"
  return `${arredondado < 0 ? "−" : "+"}${kg1(Math.abs(arredondado))} kg`
}

export function rotuloDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`
}

/** Subtítulo do Hero: a variação do período, ou o convite a registrar. */
export function subtituloDoPeso(peso: PesoDoPeriodo, intervalo: Intervalo): string {
  if (peso.variacao !== null) return `${formatarVariacao(peso.variacao)} em ${rotuloDias(intervalo.dias)}`
  if (peso.ultimaPesagem === null) return "Registre seu peso para acompanhar a tendência"
  return "Registre mais pesagens para ver a tendência"
}

/** Resumo em texto do gráfico, para leitor de tela. */
export function descricaoDoGrafico(peso: PesoDoPeriodo, intervalo: Intervalo): string {
  if (peso.atual === null) return `Peso: sem pesagens em ${rotuloDias(intervalo.dias)}`
  const partes = [`Peso, média móvel de 7 dias: ${kg1(peso.atual)} kg`]
  if (peso.variacao !== null) partes.push(`${formatarVariacao(peso.variacao)} em ${rotuloDias(intervalo.dias)}`)
  partes.push(`${peso.pesagens.length} ${peso.pesagens.length === 1 ? "pesagem" : "pesagens"} no período`)
  return partes.join("; ")
}

/** Até 4 rótulos no eixo x: as pontas e marcas intermediárias. */
export function rotulosDoEixo(intervalo: Intervalo, dominioX: readonly [number, number]): { x: number; texto: string }[] {
  const [x0, x1] = dominioX
  const n = x1 - x0 < 3 ? x1 - x0 : 3
  const xs = n === 0 ? [x0] : Array.from({ length: n + 1 }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / n))
  return [...new Set(xs)].map((x) => ({ x, texto: formatarDataCurta(somarDias(intervalo.de, x)) }))
}

// ─── Aderência, treinos e kcal do período ─────────────────────────────────────

interface ContextoDias {
  readonly hoje: ISODate
  readonly registros: readonly RegistroDeAderencia[]
  readonly planos: readonly Plano[]
}

function diasAte(intervalo: Intervalo, hoje: ISODate): ISODate[] {
  const dias: ISODate[] = []
  for (let d = intervalo.de; d <= intervalo.ate && d <= hoje; d = somarDias(d, 1)) dias.push(d)
  return dias
}

/** % inteiro; null quando o período não tem dia com Plano até hoje. */
export function aderenciaDoPeriodo(intervalo: Intervalo, ctx: ContextoDias): number | null {
  const porData = new Map(ctx.registros.map((r) => [r.data, r]))
  const valores: number[] = []
  for (const data of diasAte(intervalo, ctx.hoje)) {
    const registro = porData.get(data) ?? null
    const plano = planoDoDia(data, registro, ctx.planos)
    if (!plano) continue
    if (!registro) {
      // Sem Registro: 0%, desde que o dia tenha refeições previstas.
      if (refeicoesPlanejadasEm(plano, data).length > 0) valores.push(0)
      continue
    }
    const proporcao = proporcaoRefeicoesSeguidas(registro, plano)
    if (proporcao !== null) valores.push(proporcao)
  }
  if (valores.length === 0) return null
  return Math.round((valores.reduce((s, v) => s + v, 0) / valores.length) * 100)
}

export interface ResumoAderencia {
  readonly pct: number | null
  /** Diferença em pontos para o período anterior de mesmo tamanho. */
  readonly deltaPts: number | null
}

export function resumirAderencia(intervalo: Intervalo, ctx: ContextoDias): ResumoAderencia {
  const pct = aderenciaDoPeriodo(intervalo, ctx)
  const anterior = aderenciaDoPeriodo(intervaloAnterior(intervalo), ctx)
  return { pct, deltaPts: pct !== null && anterior !== null ? pct - anterior : null }
}

export function formatarPontos(delta: number): string {
  if (delta === 0) return "igual ao período anterior"
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${Math.abs(delta) === 1 ? "pt" : "pts"}`
}

export interface ResumoTreinos {
  readonly planejados: number
  readonly feitos: number
}

// Planejado = o Plano do dia tem Sessão para o dia da semana (mesma regra da
// Semana). Feito = treino_realizado nesse dia.
export function resumirTreinos(intervalo: Intervalo, ctx: ContextoDias): ResumoTreinos {
  const porData = new Map(ctx.registros.map((r) => [r.data, r]))
  let planejados = 0
  let feitos = 0
  for (const data of diasAte(intervalo, ctx.hoje)) {
    const registro = porData.get(data) ?? null
    if (!temTreinoPlanejado(data, registro, ctx.planos)) continue
    planejados++
    if (registro?.treino_realizado === true) feitos++
  }
  return { planejados, feitos }
}

function temTreinoPlanejado(data: ISODate, registro: RegistroDeAderencia | null, planos: readonly Plano[]): boolean {
  const plano = planoDoDia(data, registro, planos)
  const dia = diaDaSemanaDeISO(data)
  return !!plano?.sessoes_treino.some((s) => s.dia_da_semana === dia)
}

export interface ResumoKcal {
  /** Média das kcal dos dias com ao menos uma refeição seguida; null sem dias. */
  readonly media: number | null
  /** Média da meta calórica dos Planos desses mesmos dias. */
  readonly meta: number | null
  /** Os dias usam Planos com metas diferentes (troca de era no período). */
  readonly metaVaria: boolean
  readonly dias: number
}

export function resumirKcal(intervalo: Intervalo, ctx: ContextoDias): ResumoKcal {
  const kcal: number[] = []
  const metas: number[] = []
  for (const registro of ctx.registros) {
    if (registro.data < intervalo.de || registro.data > intervalo.ate || registro.data > ctx.hoje) continue
    const plano = ctx.planos.find((p) => p.id === registro.plano_id)
    if (!plano) continue
    if (!registro.registros_refeicao.some((r) => r.status === "Seguiu")) continue
    kcal.push(consumoDoDia(refeicoesPlanejadasEm(plano, registro.data), registro).kcal)
    metas.push(plano.meta_calorica_diaria)
  }
  if (kcal.length === 0) return { media: null, meta: null, metaVaria: false, dias: 0 }
  const media = (xs: number[]) => Math.round(xs.reduce((s, v) => s + v, 0) / xs.length)
  return { media: media(kcal), meta: media(metas), metaVaria: new Set(metas).size > 1, dias: kcal.length }
}

// ─── Constância ──────────────────────────────────────────────────────────────

export const DIAS_CONSTANCIA = 28

export interface DiaConstancia {
  readonly data: ISODate
  readonly hoje: boolean
  readonly temPlano: boolean
  readonly temRegistro: boolean
  /** Fração de refeições seguidas; null = sem Plano ou sem refeição prevista. */
  readonly refeicoes: number | null
  /** true = feito; false = previsto e não feito; null = descanso ou sem Plano. */
  readonly treino: boolean | null
  /** Fração da meta de água; null = sem Plano ou meta zero. */
  readonly agua: number | null
}

export function diasDeConstancia(ctx: ContextoDias, n = DIAS_CONSTANCIA): DiaConstancia[] {
  const porData = new Map(ctx.registros.map((r) => [r.data, r]))
  return Array.from({ length: n }, (_, i) => {
    const data = somarDias(ctx.hoje, i - (n - 1))
    const registro = porData.get(data) ?? null
    const plano = planoDoDia(data, registro, ctx.planos)
    if (!plano) {
      return { data, hoje: data === ctx.hoje, temPlano: false, temRegistro: !!registro, refeicoes: null, treino: null, agua: null }
    }
    const previstas = refeicoesPlanejadasEm(plano, data).length
    const refeicoes = previstas === 0 ? null : registro ? proporcaoRefeicoesSeguidas(registro, plano) : 0
    const treino = temTreinoPlanejado(data, registro, ctx.planos) ? registro?.treino_realizado === true : null
    const meta = plano.meta_agua_diaria_ml
    const agua = meta > 0 ? Math.min(1, (registro?.agua_consumida_ml ?? 0) / meta) : null
    return { data, hoje: data === ctx.hoje, temPlano: true, temRegistro: !!registro, refeicoes, treino, agua }
  })
}

const pct = (f: number) => `${Math.round(f * 100)}%`

/** "14 dez: refeições 100%, treino feito, água 80%" (+ hoje / sem registro). */
export function descreverDiaConstancia(dia: DiaConstancia): string {
  const marcas: string[] = []
  if (dia.hoje) marcas.push("hoje")
  if (!dia.temPlano) marcas.push("sem Plano")
  else if (!dia.temRegistro && !dia.hoje) marcas.push("sem registro")
  const metas: string[] = []
  if (dia.refeicoes !== null) metas.push(`refeições ${pct(dia.refeicoes)}`)
  if (dia.treino !== null) metas.push(dia.treino ? "treino feito" : "treino não feito")
  if (dia.temPlano && dia.treino === null) metas.push("descanso")
  if (dia.agua !== null) metas.push(`água ${pct(dia.agua)}`)
  const cabeca = [formatarDataCurta(dia.data), ...marcas].join(", ")
  return metas.length > 0 ? `${cabeca}: ${metas.join(", ")}` : cabeca
}
