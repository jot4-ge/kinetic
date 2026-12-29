// Calendário v2 (fase 6b, ADR-0025) — contagens do mês e aderência da semana.
// Núcleo puro; resumirMes (aderencia-core) e seus testes não mudam.
//
// Regras (auditoria da 6b, aprovada):
// - Completos = dias de nível 3; parciais = níveis 1 e 2; faltas = nível 0
//   mais os dias passados sem Registro. Hoje não conta (está em andamento).
//   Dias sem Plano vigente (antes da jornada) e dias sem refeição prevista
//   (nível indefinido) ficam de fora.
// - Coluna "SEM": média da proporção de refeições seguidas só dos dias da
//   semana COM Registro (a regra de resumirMes), até hoje.

import type { ISODate, Plano, RegistroDeAderencia } from "@/types"
import { planoVigenteEm } from "@/dominio/vigencia"
import { nivelDeAderencia, proporcaoRefeicoesSeguidas, refeicoesPlanejadasEm } from "./aderencia-core"
import { primeiroDia, somarDias, ultimoDia, type CelulaDia, type MesAno } from "./calendario-core"
import { lerChaveMes, partesDaChave } from "@/features/diario/diario-core"
import { planoDoDia } from "@/features/semana/semana-core"
import { resumirTreino } from "@/features/hoje/painel-core"
import { statusDaRefeicao } from "@/features/hoje/hoje-core"
import { temExercicios } from "@/dominio/sessao"
import { diaDaSemanaDeISO } from "@/utils/data"
import type { Exercicio, RotinaDeTreino } from "@/types"

export interface ContagensDoMes {
  readonly completos: number
  readonly parciais: number
  readonly faltas: number
}

export function contarDiasDoMes(
  ano: number,
  mes: number,
  hoje: ISODate,
  registros: readonly RegistroDeAderencia[],
  planos: readonly Plano[],
): ContagensDoMes {
  const porData = new Map(registros.map((r) => [r.data, r]))
  const porId = new Map(planos.map((p) => [p.id, p]))
  let completos = 0
  let parciais = 0
  let faltas = 0
  const fim = ultimoDia(ano, mes)
  for (let data = primeiroDia(ano, mes); data <= fim && data < hoje; data = somarDias(data, 1)) {
    const registro = porData.get(data) ?? null
    if (!registro) {
      const plano = planoVigenteEm(planos, data)
      if (plano && refeicoesPlanejadasEm(plano, data).length > 0) faltas++
      continue
    }
    const nivel = nivelDeAderencia(registro, porId.get(registro.plano_id) ?? null)
    if (nivel === null) continue
    if (nivel === 3) completos++
    else if (nivel === 0) faltas++
    else parciais++
  }
  return { completos, parciais, faltas }
}

/** % inteiro da semana (uma linha da grade); null sem dia com Registro. */
export function aderenciaDaSemana(
  semana: readonly (CelulaDia | null)[],
  hoje: ISODate,
  registros: readonly RegistroDeAderencia[],
  planos: readonly Plano[],
): number | null {
  const porData = new Map(registros.map((r) => [r.data, r]))
  const porId = new Map(planos.map((p) => [p.id, p]))
  const valores: number[] = []
  for (const celula of semana) {
    if (!celula || celula.data > hoje) continue
    const registro = porData.get(celula.data)
    if (!registro) continue
    const proporcao = proporcaoRefeicoesSeguidas(registro, porId.get(registro.plano_id) ?? null)
    if (proporcao !== null) valores.push(proporcao)
  }
  if (valores.length === 0) return null
  return Math.round((valores.reduce((s, v) => s + v, 0) / valores.length) * 100)
}

/** ?mes=AAAA-MM do Calendário; inválido = null (o Calendário abre em hoje). */
export function mesDaBusca(texto: string | null): MesAno | null {
  const chave = lerChaveMes(texto)
  return chave ? partesDaChave(chave) : null
}

// ─── Painel do dia (Calendário v2) ──────────────────────────────────────────
// Uma barra por meta do dia, na ordem do anel: refeições, treino, água. Sem o
// checklist e sem a linha antiga de jiu-jítsu (ADR-0025: ficam em /dia/:data
// e no Diário). Passado sem Registro: nenhuma barra (o painel diz "Sem
// registro"); futuro também não chega aqui.

export interface BarraDoDia {
  readonly pilar: "refeicoes" | "treino" | "agua"
  /** "Refeições", "Treino · Peito", "Descanso", "Água" */
  readonly rotulo: string
  /** "3 de 5 · em andamento", "18:30 · pendente", "1,8 de 2,8 L · em andamento" */
  readonly valor: string
  /** Preenchimento da barra, em [0, 1]; null = sem barra (descanso ou sessão sem exercícios). */
  readonly fracao: number | null
}

export interface FontesDoPainel {
  readonly hoje: ISODate
  readonly planos: readonly Plano[]
  readonly exercicios: ReadonlyMap<string, Exercicio>
  readonly rotina?: RotinaDeTreino
}

const litros = (ml: number) => (ml / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })

function estado(fracao: number, ehHoje: boolean): string {
  if (fracao >= 1) return "cumprido"
  if (ehHoje) return fracao > 0 ? "em andamento" : "pendente"
  return fracao > 0 ? "parcial" : "não feito"
}

export function barrasDoDia(data: ISODate, registro: RegistroDeAderencia | null, fontes: FontesDoPainel): BarraDoDia[] {
  const ehHoje = data === fontes.hoje
  if (!registro && !ehHoje) return []
  const plano = planoDoDia(data, registro, fontes.planos)
  if (!plano) return []
  const barras: BarraDoDia[] = []

  const previstas = refeicoesPlanejadasEm(plano, data)
  if (previstas.length > 0) {
    const seguidas = registro ? previstas.filter((r) => statusDaRefeicao(registro, r.id) === "Seguiu").length : 0
    const fracao = seguidas / previstas.length
    barras.push({ pilar: "refeicoes", rotulo: "Refeições", valor: `${seguidas} de ${previstas.length} · ${estado(fracao, ehHoje)}`, fracao })
  }

  const dia = diaDaSemanaDeISO(data)
  const sessao = plano.sessoes_treino.find((s) => s.dia_da_semana === dia)
  if (!sessao) {
    barras.push({ pilar: "treino", rotulo: "Descanso", valor: "sem treino", fracao: null })
  } else if (!temExercicios(sessao)) {
    barras.push({ pilar: "treino", rotulo: "Treino", valor: "sem exercícios", fracao: null })
  } else {
    const grupos = resumirTreino(sessao, fontes.exercicios).grupos
    const rotulo = grupos ? `Treino · ${grupos}` : "Treino"
    const feito = registro?.treino_realizado === true
    let valor = feito ? "feito" : ehHoje ? "pendente" : "não feito"
    const horario = fontes.rotina?.treinos.find((t) => t.dia_da_semana === dia)?.horario
    if (!feito && ehHoje && horario) valor = `${horario} · pendente`
    barras.push({ pilar: "treino", rotulo, valor, fracao: feito ? 1 : 0 })
  }

  const meta = plano.meta_agua_diaria_ml
  if (meta > 0) {
    const ml = registro?.agua_consumida_ml ?? 0
    const fracao = Math.min(1, ml / meta)
    barras.push({ pilar: "agua", rotulo: "Água", valor: `${litros(ml)} de ${litros(meta)} L · ${estado(fracao, ehHoje)}`, fracao })
  }
  return barras
}
