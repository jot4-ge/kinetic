import type { Macros, ObjetivoDePlano } from "@/types"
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

// As combinações de um Perfil de Dia (uma Opção por Refeição), na ordem do Banco
// e em colunas: a posição `i` de cada coluna é a mesma combinação. São números
// soltos, e não um objeto por combinação, porque um dia chega a 512 mil delas.
// As somas são as reais: escaladas e arredondadas por Opção.
export interface Combinacoes {
  readonly total: number
  readonly kcal: ArrayLike<number>
  readonly proteina_g: ArrayLike<number>
  readonly carboidrato_g: ArrayLike<number>
  readonly gordura_g: ArrayLike<number>
  readonly distancia_do_fator: ArrayLike<number> // |fator − 1| em passos inteiros
  // As Opções não escaláveis das duas são as mesmas?
  readonly mesmasNaoEscalaveis: (a: number, b: number) => boolean
}

// Critério só de kcal (ADR-0011): menor desvio, fator mais perto de 1, ordem do
// Banco. É a referência da faixa e da Refeição Livre. Devolve a posição da
// escolhida; sem combinações, -1.
export function escolherPorKcal(c: Combinacoes, alvo: AlvoDoDia): number {
  let melhor = -1
  let menorDesvio = Infinity
  let menorDistancia = Infinity
  for (let i = 0; i < c.total; i++) {
    const desvio = Math.abs(c.kcal[i] - alvo.kcal_meta)
    // Empate total fica com a primeira: só troca quem é estritamente melhor.
    if (desvio < menorDesvio || (desvio === menorDesvio && c.distancia_do_fator[i] < menorDistancia)) {
      melhor = i
      menorDesvio = desvio
      menorDistancia = c.distancia_do_fator[i]
    }
  }
  return melhor
}

// Falta ponderada de macros, em kcal (4/4/9 por grama). Zero = todas as metas
// de macros atingidas.
export function faltaDeMacros(
  proteina_g: number, carboidrato_g: number, gordura_g: number, alvo: AlvoDoDia["macros"],
): number {
  return (
    PESOS_FALTA.proteina * 4 * Math.max(0, alvo.proteina_g - proteina_g) +
    PESOS_FALTA.carboidrato * 4 * Math.max(0, alvo.carboidrato_g - carboidrato_g) +
    PESOS_FALTA.gordura * 9 * Math.max(0, alvo.gordura_g - gordura_g)
  )
}

// Escolha do ADR-0027, em ordem: faixa de kcal, sem déficit novo, Refeição Livre
// como na escolha por kcal, piso de proteína, menor falta de macros, fator mais
// perto de 1, menor desvio de kcal, ordem do Banco. Devolve a posição da
// escolhida; sem combinações, -1.
export function escolherCombinacao(c: Combinacoes, alvo: AlvoDoDia): number {
  const referencia = escolherPorKcal(c, alvo)
  if (referencia < 0) return -1

  const menorDesvio = Math.abs(c.kcal[referencia] - alvo.kcal_meta)
  const aceitaDeficit = AJUSTES_OBJETIVO[alvo.objetivo] < 0
  // Em centésimos de grama, para a conta ser inteira.
  const piso = PISO_PROTEINA_PCT * alvo.macros.proteina_g

  let melhor = -1
  let dele = { piso: Infinity, falta: Infinity, distancia: Infinity, desvio: Infinity }
  for (let i = 0; i < c.total; i++) {
    const saldo = c.kcal[i] - alvo.kcal_meta
    const desvio = Math.abs(saldo)
    const naFaixa = desvio <= menorDesvio ||
      ((saldo >= 0 || aceitaDeficit) && 100 * desvio <= FAIXA_KCAL_PCT * alvo.kcal_meta)
    if (!naFaixa) continue

    const faltaDoPiso = Math.max(0, piso - 100 * c.proteina_g[i])
    if (faltaDoPiso > dele.piso) continue
    const falta = faltaDeMacros(c.proteina_g[i], c.carboidrato_g[i], c.gordura_g[i], alvo.macros)
    const distancia = c.distancia_do_fator[i]
    // A primeira diferença decide; empate total fica com a que veio antes.
    const diferenca =
      faltaDoPiso - dele.piso || falta - dele.falta || distancia - dele.distancia || desvio - dele.desvio
    // As Opções não escaláveis (hoje, só a Refeição Livre) têm macros estimados:
    // quem decide se elas entram é a kcal, nunca a distância de macros.
    if (diferenca < 0 && c.mesmasNaoEscalaveis(i, referencia)) {
      melhor = i
      dele = { piso: faltaDoPiso, falta, distancia, desvio }
    }
  }
  return melhor
}
