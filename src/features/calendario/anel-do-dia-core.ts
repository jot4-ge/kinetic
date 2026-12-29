// O anel de três arcos de um dia (refeições, treino, água) — núcleo puro, sem
// React nem persistência. A regra nasceu na Constância do Progresso (fase 5) e
// é a mesma no Diário e no Calendário v2 (fase 6b, ADR-0025):
//
// - refeições: fração das refeições previstas pelo Plano do dia que foram
//   seguidas; sem Registro vale 0; null se o dia não prevê refeição;
// - treino: o Plano do dia tem Sessão com exercícios para o dia da semana? true =
//   feito, false = previsto e não feito; null = descanso ou Sessão sem exercícios
//   (o dia não tem arco de treino);
// - água: fração da meta do Plano, até 1; null se a meta é zero.
//
// O Plano do dia é o do Registro (plano_id) ou, sem Registro, o vigente na data.

import type { ISODate, Plano, RegistroDeAderencia } from "@/types"
import { temExercicios } from "@/dominio/sessao"
import { diaDaSemanaDeISO } from "@/utils/data"
import { proporcaoRefeicoesSeguidas, refeicoesPlanejadasEm } from "./aderencia-core"
import { planoDoDia } from "@/features/semana/semana-core"

export interface AnelDoDia {
  readonly data: ISODate
  readonly hoje: boolean
  readonly temPlano: boolean
  readonly temRegistro: boolean
  /** Fração de refeições seguidas; null = sem Plano ou sem refeição prevista. */
  readonly refeicoes: number | null
  /** true = feito; false = previsto e não feito; null = descanso, Sessão sem exercícios ou sem Plano. */
  readonly treino: boolean | null
  /** O Plano tem Sessão no dia, mas sem nenhum exercício (treino = null). */
  readonly semExercicios: boolean
  /** Fração da meta de água; null = sem Plano ou meta zero. */
  readonly agua: number | null
}

const sessaoNoDia = (plano: Plano | null, data: ISODate) =>
  plano?.sessoes_treino.find((s) => s.dia_da_semana === diaDaSemanaDeISO(data))

/** O Plano do dia tem Sessão de treino, com exercícios, para o dia da semana. */
export function temTreinoPlanejado(data: ISODate, registro: RegistroDeAderencia | null, planos: readonly Plano[]): boolean {
  return temExercicios(sessaoNoDia(planoDoDia(data, registro, planos), data))
}

export function anelDoDia(
  data: ISODate,
  registro: RegistroDeAderencia | null,
  planos: readonly Plano[],
  hoje: ISODate,
): AnelDoDia {
  const plano = planoDoDia(data, registro, planos)
  if (!plano) {
    return {
      data, hoje: data === hoje, temPlano: false, temRegistro: !!registro, refeicoes: null, treino: null, semExercicios: false, agua: null,
    }
  }
  const previstas = refeicoesPlanejadasEm(plano, data).length
  const refeicoes = previstas === 0 ? null : registro ? proporcaoRefeicoesSeguidas(registro, plano) : 0
  const sessao = sessaoNoDia(plano, data)
  const treino = temExercicios(sessao) ? registro?.treino_realizado === true : null
  const semExercicios = !!sessao && !temExercicios(sessao)
  const meta = plano.meta_agua_diaria_ml
  const agua = meta > 0 ? Math.min(1, (registro?.agua_consumida_ml ?? 0) / meta) : null
  return { data, hoje: data === hoje, temPlano: true, temRegistro: !!registro, refeicoes, treino, semExercicios, agua }
}
