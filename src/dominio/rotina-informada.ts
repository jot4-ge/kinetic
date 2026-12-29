// Rotina informada (ADR-0032): o que mudou entre a rotina que a pessoa quer agora
// e a que gerou o Plano. Lógica pura; a diferença é calculada, nunca gravada.

import { treinoDaRotina } from "@/banco-opcoes"
import type { RotinaDesejada, RotinaDeTreino, RotinaInformada } from "@/types"

// Na ordem em que a tela os cita. "horarios" = acordar, dormir e horários editados
// das refeições; horário e duração do treino não contam (ADR-0021).
export type MotivoDaDiferenca =
  | "plano-sem-rotina"
  | "dias" | "tempo" | "nivel" | "local"
  | "refeicoes" | "refeicao-livre" | "horarios" | "suplementos" | "restricoes"

const DIA = 24 * 60
const VIGILIA_MINIMA = 12 * 60 // a do Motor (criarMolde)

const minutosDe = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))
// Antes de acordar no relógio = na madrugada seguinte.
const depoisDe = (acordar: number, minutos: number) => (minutos < acordar ? minutos + DIA : minutos)

/** Ao menos 12 horas entre acordar e dormir, o mínimo para gerar um Plano. */
export function temVigiliaMinima({ acordar, dormir }: Pick<RotinaInformada, "acordar" | "dormir">): boolean {
  const de = minutosDe(acordar)
  return depoisDe(de, minutosDe(dormir)) - de >= VIGILIA_MINIMA
}

/** Os treinos da agenda, em dias da rotina, que caem fora do período entre acordar e
 *  dormir. Com algum, o Motor recusa a rotina. */
export function treinosForaDoPeriodo(
  { dias_treino, acordar, dormir }: Pick<RotinaInformada, "dias_treino" | "acordar" | "dormir">,
  agenda: RotinaDeTreino | undefined,
): RotinaDeTreino["treinos"] {
  const de = minutosDe(acordar)
  const ate = depoisDe(de, minutosDe(dormir))
  return (agenda?.treinos ?? []).filter(t =>
    dias_treino.includes(t.dia_da_semana) && depoisDe(de, minutosDe(t.horario)) >= ate)
}

const emOrdem = (lista: readonly string[] = []) => [...new Set(lista)].sort()

// Cada parte numa forma única: o que dá o mesmo Plano fica igual.
function partes(r: RotinaDesejada | RotinaInformada): Record<Exclude<MotivoDaDiferenca, "plano-sem-rotina">, unknown> {
  const { tempo_min, experiencia, local } = treinoDaRotina(r)
  // Ausente = não informado, e o Motor não tira nada: o mesmo que usar os dois (ADR-0029).
  const { whey, creatina } = r.suplementos ?? { whey: true, creatina: true }
  return {
    "dias": emOrdem(r.dias_treino),
    "tempo": tempo_min,
    "nivel": experiencia,
    "local": local,
    "refeicoes": r.refeicoes_por_dia,
    "refeicao-livre": emOrdem((r.refeicoes_livres ?? []).map(({ dia, refeicao = "almoco" }) => `${dia} ${refeicao}`)),
    "horarios": [r.acordar, r.dormir, ...Object.entries(r.horarios ?? {}).map(([id, h]) => `${id} ${h}`).sort()],
    "suplementos": [whey, creatina],
    "restricoes": emOrdem(r.restricoes),
  }
}

// Vazia = nada a oferecer. Sem rotina desejada também, que é o app de quem nunca
// informou uma. `doPlano` ausente: o Plano saiu do cronograma padrão.
export function compararRotinas(
  desejada: RotinaDesejada | undefined, doPlano: RotinaInformada | undefined,
): readonly MotivoDaDiferenca[] {
  if (!desejada) return []
  if (!doPlano) return ["plano-sem-rotina"]
  const agora = partes(desejada)
  const antes = partes(doPlano)
  return (Object.keys(agora) as (keyof typeof agora)[])
    .filter(parte => JSON.stringify(agora[parte]) !== JSON.stringify(antes[parte]))
}
