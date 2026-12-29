// Núcleo puro do painel da tela Hoje (fase 3 da remodelagem, ADR-0022): sem
// React, sem persistência, sem DOM, sem relógio. Só LÊ Plano e Registro e deriva
// o que a tela mostra. Nada aqui grava dado novo nem precisa de campo novo no
// schema: cada derivação parte de campos que já existem.
//
// As regras de produto foram decididas na auditoria da fase 3:
//   - estado do dia: cumprido = todas as refeições previstas com Seguiu e, em
//     dia de sessão, o treino feito; senão treino (há sessão) ou descanso. Sessão
//     sem exercícios vale como dia sem treino, com título próprio;
//   - refeição atual: a última sem registro cujo horário já passou; não havendo,
//     a próxima sem registro; tudo registrado, nenhuma;
//   - sequência: dias seguidos em que TODAS as refeições previstas tiveram
//     Seguiu (treino e água não entram); hoje só conta depois de completo;
//   - semana: domingo a sábado, % de refeições seguidas por dia (a mesma
//     proporção do Calendário, aderencia-core), dias futuros sem dado;
//   - água em copos de 250 ml, o mesmo passo do botão de água.
// O ritmo esperado do dia ficou fora do v1 (docs/ideias.md).

import type {
  Exercicio, GrupoMuscular, ISODate, OpcaoDeRefeicao, Plano, Refeicao, RegistroDeAderencia, SessaoTreino,
} from "@/types"
import { temExercicios } from "@/dominio/sessao"
import { desvioDoDia, porcaoDaOpcao } from "@/motor-geracao"
import { planoVigenteEm } from "@/dominio/vigencia"
import { indiceDiaSemana, somarDias } from "@/features/calendario/calendario-core"
import { proporcaoRefeicoesSeguidas } from "@/features/calendario/aderencia-core"
import { formatarRepeticao, statusDaRefeicao } from "./hoje-core"

// ─── Data ─────────────────────────────────────────────────────────────────────

export const DIA_CURTO = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const
export const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const

// "Qua · 29 jul". O Hero põe em caixa alta (CSS); o leitor de tela lê o texto.
export function formatarEyebrow(data: ISODate): string {
  const [, mes, dia] = data.split("-").map(Number)
  return `${DIA_CURTO[indiceDiaSemana(data)]} · ${dia} ${MES_CURTO[mes - 1]}`
}

// "HH:MM" local — o formato de Refeicao.horario, comparável lexicalmente.
export function horaDe(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

// ─── Água ─────────────────────────────────────────────────────────────────────

export const ML_POR_COPO = 250

// "1,8 L": uma casa decimal, vírgula.
export function formatarLitros(ml: number): string {
  return `${(ml / 1000).toFixed(1).replace(".", ",")} L`
}

// A meta em copos de 250 ml (arredonda para cima: o último copo pode ser parcial)
// e os copos já cheios (só os inteiros contam).
export function contarCopos(consumidaMl: number, metaMl: number): { cheios: number; total: number } {
  const total = Math.max(1, Math.ceil(metaMl / ML_POR_COPO))
  const cheios = Math.min(total, Math.floor(Math.max(0, consumidaMl) / ML_POR_COPO))
  return { cheios, total }
}

// ─── Refeições e consumo ──────────────────────────────────────────────────────

export interface Consumo {
  readonly kcal: number
  readonly proteina_g: number
  readonly carboidrato_g: number
  readonly gordura_g: number
}

// Kcal e macros das refeições previstas com Seguiu. Vale o que o Registro diz
// ter sido comido (macros_reais), senão a Opção seguida, senão a primeira Opção.
export function consumoDoDia(refeicoes: readonly Refeicao[], registro: RegistroDeAderencia): Consumo {
  const total = { kcal: 0, proteina_g: 0, carboidrato_g: 0, gordura_g: 0 }
  for (const refeicao of refeicoes) {
    const entrada = registro.registros_refeicao.find((r) => r.refeicao_id === refeicao.id)
    if (!entrada || entrada.status !== "Seguiu") continue
    const macros =
      entrada.macros_reais ??
      refeicao.opcoes.find((o) => o.id === entrada.opcao_seguida_id)?.macros ??
      refeicao.opcoes[0]?.macros
    if (!macros) continue
    total.kcal += macros.kcal
    total.proteina_g += macros.proteina_g
    total.carboidrato_g += macros.carboidrato_g
    total.gordura_g += macros.gordura_g
  }
  return total
}

// "porção ×1,25" quando o Motor escalou a Opção (ADR-0011). Porção 1 — inclusive
// Plano antigo, sem o campo, e a Refeição Livre — não mostra nada.
export function rotuloPorcao(opcao: OpcaoDeRefeicao | undefined): string | null {
  const porcao = opcao ? porcaoDaOpcao(opcao) : 1
  return porcao === 1 ? null : `porção ×${porcao.toLocaleString("pt-BR")}`
}

// Aviso honesto e discreto quando a soma do cardápio do dia não fecha a meta
// (fora de ±TOLERANCIA_META). Vale para Plano novo e antigo. O Plano novo diz
// quanto falta e, se o Motor bateu no limite, cita o limite de porção; o Plano
// antigo (sem `porcao`) diz que foi gerado antes da correção e manda gerar outro
// em Perfil. Dentro da tolerância: null.
export function avisoDeDesvio(refeicoes: readonly Refeicao[], meta_kcal: number): string | null {
  if (refeicoes.length === 0) return null
  const d = desvioDoDia(refeicoes, meta_kcal)
  if (!d.fora_da_tolerancia) return null
  const kcal = Math.round(Math.abs(d.desvio_kcal)).toLocaleString("pt-BR")
  if (d.plano_antigo) {
    const comparacao = d.desvio_kcal < 0 ? "a menos" : "a mais"
    return `Este plano soma ~${kcal} kcal ${comparacao} que a meta. Foi gerado antes da correção; gere um novo plano em Perfil.`
  }
  const pct = Math.round(Math.abs(d.desvio_pct) * 100)
  const sentido = d.desvio_kcal < 0 ? "abaixo" : "acima"
  const limite = d.no_limite && d.limite !== null ? ` (limite de porção ×${d.limite.toLocaleString("pt-BR")})` : ""
  return `Cardápio ~${kcal} kcal (${pct}%) ${sentido} da meta${limite}.`
}

// Marca curta do cartão de dia da Semana: o desvio percentual quando o cardápio
// sai da tolerância ("−29%", "+11%"), com o rótulo para leitor de tela por
// extenso. Dentro da tolerância (ou sem refeições): null, nada aparece.
export function marcaDeDesvio(
  refeicoes: readonly Refeicao[],
  meta_kcal: number,
): { readonly texto: string; readonly rotulo: string } | null {
  if (refeicoes.length === 0) return null
  const d = desvioDoDia(refeicoes, meta_kcal)
  if (!d.fora_da_tolerancia) return null
  const pct = Math.round(Math.abs(d.desvio_pct) * 100)
  const abaixo = d.desvio_kcal < 0
  return {
    texto: `${abaixo ? "−" : "+"}${pct}%`,
    rotulo: `cardápio ${pct}% ${abaixo ? "abaixo" : "acima"} da meta`,
  }
}

// Kcal que faltam para a meta. Passou da meta: 0 restantes e `acima`.
export function kcalRestantes(meta: number, consumidas: number): { restantes: number; acima: boolean } {
  return { restantes: Math.max(0, meta - consumidas), acima: consumidas > meta }
}

export function refeicoesSeguidas(refeicoes: readonly Refeicao[], registro: RegistroDeAderencia): number {
  return refeicoes.filter((r) => statusDaRefeicao(registro, r.id) === "Seguiu").length
}

const semRegistro = (registro: RegistroDeAderencia) => (r: Refeicao) => statusDaRefeicao(registro, r.id) === null

// Refeições em ordem de horário (o Plano já as guarda assim; aqui não se confia).
const porHorario = (refeicoes: readonly Refeicao[]) => [...refeicoes].sort((a, b) => a.horario.localeCompare(b.horario))

export function refeicaoAtual(
  refeicoes: readonly Refeicao[],
  registro: RegistroDeAderencia,
  hora: string,
): Refeicao | null {
  const pendentes = porHorario(refeicoes).filter(semRegistro(registro))
  const passadas = pendentes.filter((r) => r.horario <= hora)
  return passadas[passadas.length - 1] ?? pendentes[0] ?? null
}

// A primeira refeição sem registro com horário ainda por vir.
export function proximaRefeicao(
  refeicoes: readonly Refeicao[],
  registro: RegistroDeAderencia,
  hora: string,
): Refeicao | null {
  return porHorario(refeicoes).filter(semRegistro(registro)).find((r) => r.horario > hora) ?? null
}

// ─── Estado do dia ────────────────────────────────────────────────────────────

export type EstadoDoDia = "treino" | "descanso" | "cumprido"

export const TITULO_DO_ESTADO: Record<EstadoDoDia, string> = {
  treino: "Dia de treino",
  descanso: "Dia de descanso",
  cumprido: "Dia cumprido",
}

/** O título do Hero: o do estado ou, com a sessão vazia e o dia ainda não cumprido, "Dia sem exercícios". */
export function tituloDoDia(estado: EstadoDoDia, treino: ResumoTreino | null): string {
  return estado === "descanso" && treino?.semExercicios ? "Dia sem exercícios" : TITULO_DO_ESTADO[estado]
}

export function estadoDoDia(
  refeicoes: readonly Refeicao[],
  registro: RegistroDeAderencia,
  temTreino: boolean,
): EstadoDoDia {
  const todas = refeicoes.length > 0 && refeicoesSeguidas(refeicoes, registro) === refeicoes.length
  if (todas && (!temTreino || registro.treino_realizado === true)) return "cumprido"
  return temTreino ? "treino" : "descanso"
}

// ─── Treino ───────────────────────────────────────────────────────────────────

const GRUPO_LABEL: Record<GrupoMuscular, string> = {
  Peito: "peito",
  Triceps: "tríceps",
  Costas: "costas",
  Biceps: "bíceps",
  Ombros: "ombros",
  Quadriceps: "quadríceps",
  Gluteo: "glúteo",
  Isquiotibiais: "isquiotibiais",
  Panturrilha: "panturrilha",
  Abdomen: "abdômen",
}

// "a", "a e b", "a, b e c" — com a primeira letra maiúscula.
function listarEmPortugues(itens: readonly string[]): string {
  if (itens.length === 0) return ""
  const texto = itens.length === 1 ? itens[0] : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export interface ExercicioDoTreino {
  readonly id: string
  readonly nome: string
  readonly prescricao: string
}

// "Corpo inteiro" pede peito, costas e pernas (quadríceps ou isquiotibiais). Só ter
// muitos grupos não basta: o sábado do treino padrão tem cinco, sem peito.
function ehCorpoInteiro(grupos: readonly string[]): boolean {
  const tem = (g: GrupoMuscular) => grupos.includes(GRUPO_LABEL[g])
  return tem("Peito") && tem("Costas") && (tem("Quadriceps") || tem("Isquiotibiais"))
}

export interface ResumoTreino {
  /** O nome da sessão em Hoje e na Semana: os grupos ou, com peito, costas e pernas, "Corpo inteiro". */
  readonly nome: string
  /** "Costas e bíceps": o grupo principal de cada exercício, na ordem da sessão. */
  readonly grupos: string
  readonly exercicios: readonly ExercicioDoTreino[]
  readonly totalSeries: number
  /** A sessão existe no Plano, mas não tem nenhum exercício. */
  readonly semExercicios: boolean
  /** Quantos exercícios da sessão o app não conhece: o id não está na store (ADR-0031). */
  readonly ausentes: number
}

// Cada slot mostra a primeira Opção (como a tela antiga). Slot cujo exercício
// não está na store fica de fora da lista e entra na conta de `ausentes`.
export function resumirTreino(sessao: SessaoTreino, exercicios: ReadonlyMap<string, Exercicio>): ResumoTreino {
  const lista: ExercicioDoTreino[] = []
  let totalSeries = 0
  for (const ex of exerciciosDaSessao(sessao, exercicios)) {
    lista.push({ id: ex.slotId, nome: ex.exercicio.nome, prescricao: `${ex.exercicio.series} × ${formatarRepeticao(ex.exercicio.repeticao)}` })
    totalSeries += ex.exercicio.series
  }
  const lidos = gruposDoTreino(sessao, exercicios)
  const grupos = listarEmPortugues(lidos)
  return {
    nome: ehCorpoInteiro(lidos) ? "Corpo inteiro" : grupos, grupos, exercicios: lista, totalSeries,
    semExercicios: !temExercicios(sessao), ausentes: sessao.slots.length - lista.length,
  }
}

/** Os grupos principais da sessão, em minúsculas, sem repetir, na ordem dos exercícios ("peito", "tríceps"). */
export function gruposDoTreino(sessao: SessaoTreino, exercicios: ReadonlyMap<string, Exercicio>): string[] {
  const grupos: string[] = []
  for (const { exercicio } of exerciciosDaSessao(sessao, exercicios)) {
    const principal = exercicio.grupos_musculares[0]
    if (principal && !grupos.includes(GRUPO_LABEL[principal])) grupos.push(GRUPO_LABEL[principal])
  }
  return grupos
}

function exerciciosDaSessao(sessao: SessaoTreino, exercicios: ReadonlyMap<string, Exercicio>) {
  const lista: { slotId: string; exercicio: Exercicio }[] = []
  for (const slot of [...sessao.slots].sort((a, b) => a.ordem - b.ordem)) {
    const ex = slot.opcoes[0] && exercicios.get(slot.opcoes[0].exercicio_id)
    if (ex) lista.push({ slotId: slot.id, exercicio: ex })
  }
  return lista
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** O aviso do cartão quando o app não conhece algum exercício da sessão; null = conhece todos. */
export function avisoDeAusentes({ ausentes, exercicios }: ResumoTreino): string | null {
  if (ausentes === 0) return null
  const quais = exercicios.length === 0
    ? "Os exercícios deste treino não aparecem"
    : plural(ausentes, "exercício não aparece", "exercícios não aparecem")
  return `${quais} nesta versão do app. Atualize o app para ver.`
}

// Subtítulo do Hero: o treino do dia ("Costas e bíceps · 6 exercícios") ou, sem
// sessão, as refeições previstas. Com todos os exercícios desconhecidos há treino,
// então o subtítulo não diz "Sem treino".
export function subtituloDoDia(treino: ResumoTreino | null, totalRefeicoes: number): string {
  if (treino && treino.exercicios.length > 0) {
    const contagem = plural(treino.exercicios.length, "exercício", "exercícios")
    return treino.nome ? `${treino.nome} · ${contagem}` : contagem
  }
  const refeicoes = plural(totalRefeicoes, "refeição prevista", "refeições previstas")
  return treino && treino.ausentes > 0 ? refeicoes : `Sem treino · ${refeicoes}`
}

// ─── Semana e sequência ───────────────────────────────────────────────────────

// Do domingo ao sábado da semana de `hoje` (mesmo início do Calendário).
export function diasDaSemana(hoje: ISODate): ISODate[] {
  const domingo = somarDias(hoje, -indiceDiaSemana(hoje))
  return Array.from({ length: 7 }, (_, i) => somarDias(domingo, i))
}

export interface DiaDaSemanaResumo {
  readonly data: ISODate
  /** % de refeições seguidas, inteiro; null = sem dado (futuro ou sem Plano). */
  readonly valor: number | null
  readonly hoje: boolean
}

// Cada Registro é medido contra o Plano dele (plano_id imutável, ADR-0015).
// Dia já passado sem Registro, com Plano vigente: 0% — nada foi registrado.
export function resumirSemana(
  hoje: ISODate,
  registros: readonly RegistroDeAderencia[],
  planos: readonly Plano[],
): DiaDaSemanaResumo[] {
  const porData = new Map(registros.map((r) => [r.data, r]))
  const porId = new Map(planos.map((p) => [p.id as string, p]))
  return diasDaSemana(hoje).map((data) => {
    const registro = porData.get(data)
    let valor: number | null
    if (data > hoje) valor = null
    else if (registro) {
      const proporcao = proporcaoRefeicoesSeguidas(registro, porId.get(registro.plano_id) ?? null)
      valor = proporcao === null ? null : Math.round(proporcao * 100)
    } else valor = planoVigenteEm(planos, data) ? 0 : null
    return { data, valor, hoje: data === hoje }
  })
}

// Dias seguidos com todas as refeições previstas seguidas, contando para trás a
// partir de ontem; hoje entra na conta só quando já está completo (um dia em
// andamento não quebra a sequência).
export function sequenciaDeDias(
  hoje: ISODate,
  registros: readonly RegistroDeAderencia[],
  planos: readonly Plano[],
): number {
  const porData = new Map(registros.map((r) => [r.data, r]))
  const porId = new Map(planos.map((p) => [p.id as string, p]))
  const completo = (data: ISODate) => {
    const registro = porData.get(data)
    return !!registro && proporcaoRefeicoesSeguidas(registro, porId.get(registro.plano_id) ?? null) === 1
  }

  let total = completo(hoje) ? 1 : 0
  for (let data = somarDias(hoje, -1); completo(data); data = somarDias(data, -1)) total++
  return total
}

export function formatarSequencia(dias: number): string {
  return dias === 1 ? "1 dia seguido" : `${dias} dias seguidos`
}
