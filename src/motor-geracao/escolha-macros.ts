import type { Macros, ObjetivoDePlano, OpcaoDeRefeicao } from "@/types"
import { AJUSTES_OBJETIVO } from "./calculo-calorico"

// Escolha da combinação de Opções por macros, dentro de uma faixa de kcal
// (ADR-0027). Funções puras. Toda comparação usa inteiros (kcal, gramas e o
// fator em passos), para o desempate não depender de ruído de ponto flutuante.

// Faixa de kcal: combinações a até 1% da meta são equivalentes em kcal.
export const FAIXA_KCAL_PCT = 1

// Piso de proteína, em % da meta de proteína do Plano.
export const PISO_PROTEINA_PCT = 95

// Peso da falta de cada macro, em kcal. A sobra não conta: com a kcal fechada,
// ela já aparece como falta de outro macro.
export const PESOS_FALTA = { proteina: 1, carboidrato: 1, gordura: 2 } as const

// O que o cardápio de um Perfil de Dia tem de atingir. `kcal_meta` é a meta
// arredondada, a mesma que o Plano guarda; `macros` são as metas em gramas.
export interface AlvoDoDia {
  readonly kcal_meta: number
  readonly macros: Pick<Macros, "proteina_g" | "carboidrato_g" | "gordura_g">
  readonly objetivo: ObjetivoDePlano
}

// Uma combinação (uma Opção por Refeição) já com o fator que fecha a kcal.
export interface Candidata {
  readonly escolhidas: readonly OpcaoDeRefeicao[]
  readonly fator: number
  readonly distancia_do_fator: number // |fator − 1| em passos inteiros
  readonly soma: Macros               // soma real, escalada e arredondada por Opção
}

const desvio = (c: Candidata, alvo: AlvoDoDia): number => c.soma.kcal - alvo.kcal_meta

// Primeira diferença entre duas listas de critérios: negativo = `a` vem antes.
function comparar(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

// A de menor critério; empate total fica com a primeira, na ordem do Banco.
function menorPor(
  candidatas: readonly Candidata[],
  criterio: (c: Candidata) => readonly number[],
): Candidata | null {
  let melhor: { readonly c: Candidata; readonly k: readonly number[] } | null = null
  for (const c of candidatas) {
    const k = criterio(c)
    if (!melhor || comparar(k, melhor.k) < 0) melhor = { c, k }
  }
  return melhor?.c ?? null
}

// Critério só de kcal (ADR-0011): menor desvio, fator mais perto de 1, ordem do
// Banco. É a referência da faixa e da Refeição Livre.
export function escolherPorKcal(candidatas: readonly Candidata[], alvo: AlvoDoDia): Candidata | null {
  return menorPor(candidatas, c => [Math.abs(desvio(c, alvo)), c.distancia_do_fator])
}

// Falta ponderada de macros, em kcal (4/4/9 por grama). Zero = todas as metas
// de macros atingidas.
export function faltaDeMacros(soma: Macros, alvo: AlvoDoDia["macros"]): number {
  const falta = (meta: number, valor: number) => Math.max(0, meta - valor)
  return (
    PESOS_FALTA.proteina * 4 * falta(alvo.proteina_g, soma.proteina_g) +
    PESOS_FALTA.carboidrato * 4 * falta(alvo.carboidrato_g, soma.carboidrato_g) +
    PESOS_FALTA.gordura * 9 * falta(alvo.gordura_g, soma.gordura_g)
  )
}

// Quanto falta para o piso de proteína (em centésimos de grama, inteiro).
function faltaParaOPiso(c: Candidata, alvo: AlvoDoDia): number {
  return Math.max(0, PISO_PROTEINA_PCT * alvo.macros.proteina_g - 100 * c.soma.proteina_g)
}

// As Opções não escaláveis (hoje, só a Refeição Livre) têm macros estimados:
// quem decide se elas entram é a kcal, nunca a distância de macros.
function mesmasNaoEscalaveis(a: Candidata, b: Candidata): boolean {
  return a.escolhidas.every((o, i) => {
    const outra = b.escolhidas[i]
    if (o.escalavel !== false && outra.escalavel !== false) return true
    return o.id === outra.id
  })
}

// Escolha do ADR-0027, em ordem: faixa de kcal, sem déficit novo, Refeição Livre
// como na escolha por kcal, piso de proteína, menor falta de macros, fator mais
// perto de 1, menor desvio de kcal, ordem do Banco.
export function escolherCombinacao(candidatas: readonly Candidata[], alvo: AlvoDoDia): Candidata | null {
  const referencia = escolherPorKcal(candidatas, alvo)
  if (!referencia) return null

  const menorDesvio = Math.abs(desvio(referencia, alvo))
  const naFaixa = (d: number) => d <= menorDesvio || 100 * d <= FAIXA_KCAL_PCT * alvo.kcal_meta
  const aceitaDeficit = AJUSTES_OBJETIVO[alvo.objetivo] < 0

  const elegiveis = candidatas.filter(c => {
    const d = desvio(c, alvo)
    const kcalOk = d >= 0 || aceitaDeficit ? naFaixa(Math.abs(d)) : -d <= menorDesvio
    return kcalOk && mesmasNaoEscalaveis(c, referencia)
  })

  return menorPor(elegiveis, c => [
    faltaParaOPiso(c, alvo),
    faltaDeMacros(c.soma, alvo.macros),
    c.distancia_do_fator,
    Math.abs(desvio(c, alvo)),
  ])
}
