import type { Macros, OpcaoDeRefeicao, Refeicao } from "@/types"
import { escolherCombinacao } from "./escolha-macros"
import type { AlvoDoDia, Combinacoes } from "./escolha-macros"

// Fator de porção por Perfil de Dia (ADR-0011, revisado).
//
// O Banco só alcança, por perfil, uma faixa fixa de kcal; escalar a porção
// fecha a meta dentro dessa limitação. Um único fator por perfil: preserva as
// proporções do cardápio curado e não exige pesos por slot.

// Limites do fator. Fora deles o desvio é residual e declarado (nunca se
// inventa uma porção absurda).
export const PORCAO_MIN = 0.7
export const PORCAO_MAX = 1.5

// Passo do fator: legível na tela ("porção ×1,25").
export const PASSO_PORCAO = 0.05

// Tolerância declarada: soma do Perfil de Dia dentro de ±3% da
// meta_calorica_diaria conta como "fecha a meta". Fora disso, a UI avisa.
export const TOLERANCIA_META = 0.03

const PASSOS_POR_UNIDADE = Math.round(1 / PASSO_PORCAO)
const PASSOS_MIN = Math.round(PORCAO_MIN * PASSOS_POR_UNIDADE)
const PASSOS_MAX = Math.round(PORCAO_MAX * PASSOS_POR_UNIDADE)
const FATORES = PASSOS_MAX - PASSOS_MIN + 1 // quantos fatores existem

// Fator em passos inteiros, já limitado.
function emPassos(fator: number): number {
  return Math.min(PASSOS_MAX, Math.max(PASSOS_MIN, Math.round(fator * PASSOS_POR_UNIDADE)))
}

// Fator ideal arredondado ao passo e limitado a [PORCAO_MIN, PORCAO_MAX].
// Dividir por inteiros mantém valores exatos (1,25 e não 1,2500000000000002).
export function arredondarPorcao(fator: number): number {
  return emPassos(fator) / PASSOS_POR_UNIDADE
}

const ehEscalavel = (opcao: OpcaoDeRefeicao): boolean => opcao.escalavel !== false

function escalarMacros(macros: Macros, fator: number): Macros {
  return {
    kcal:          Math.round(macros.kcal * fator),
    proteina_g:    Math.round(macros.proteina_g * fator),
    carboidrato_g: Math.round(macros.carboidrato_g * fator),
    gordura_g:     Math.round(macros.gordura_g * fator),
  }
}

// Fator efetivo de uma Opção do Plano. Plano anterior ao ADR-0011 revisado não
// tem `porcao`: vale 1 (nada é reescrito nem migrado).
export function porcaoDaOpcao(opcao: OpcaoDeRefeicao): number {
  return opcao.porcao ?? 1
}

// Opção escolhida, com macros escalados e o fator registrado. Opção não
// escalável fica com macros intactos e porcao 1.
export function escalarOpcao(opcao: OpcaoDeRefeicao, fator: number): OpcaoDeRefeicao {
  if (!ehEscalavel(opcao)) return { ...opcao, porcao: 1 }
  return { ...opcao, macros: escalarMacros(opcao.macros, fator), porcao: fator }
}

// Fator de uma combinação, em passos: o que fecha (meta − kcal das não escaláveis)
// ÷ soma das escaláveis, arredondado e limitado. Sem parte escalável não há o que
// escalar: fator 1.
function passosDaCombinacao(kcal_meta: number, kcal_fixa: number, kcal_escalavel: number): number {
  return kcal_escalavel <= 0 ? PASSOS_POR_UNIDADE : emPassos((kcal_meta - kcal_fixa) / kcal_escalavel)
}

// Metade de um dia: as combinações das Refeições dela, já somadas. As somas
// escaladas ficam prontas para cada fator possível, em `(passo − PASSOS_MIN) ×
// total + combinação`.
interface Metade {
  readonly total: number
  readonly kcal_fixa: Float64Array
  readonly kcal_escalavel: Float64Array
  readonly kcal: Float64Array
  readonly proteina_g: Float64Array
  readonly carboidrato_g: Float64Array
  readonly gordura_g: Float64Array
}

function somarMetade(refeicoes: readonly Refeicao[]): Metade {
  // Cada Opção é escalada uma vez por fator, não uma vez por combinação.
  const escalada = new Map(refeicoes.flatMap(r => r.opcoes).map(o => [o, Array.from(
    { length: FATORES }, (_, f) => escalarOpcao(o, (PASSOS_MIN + f) / PASSOS_POR_UNIDADE).macros,
  )]))
  let grupos: readonly (readonly OpcaoDeRefeicao[])[] = [[]]
  for (const { opcoes } of refeicoes) grupos = grupos.flatMap(g => opcoes.map(o => [...g, o]))

  const total = grupos.length
  const coluna = (n: number) => new Float64Array(n)
  const m: Metade = {
    total, kcal_fixa: coluna(total), kcal_escalavel: coluna(total),
    kcal: coluna(FATORES * total), proteina_g: coluna(FATORES * total),
    carboidrato_g: coluna(FATORES * total), gordura_g: coluna(FATORES * total),
  }
  grupos.forEach((grupo, i) => {
    for (const opcao of grupo) {
      if (ehEscalavel(opcao)) m.kcal_escalavel[i] += opcao.macros.kcal
      else m.kcal_fixa[i] += opcao.macros.kcal
      escalada.get(opcao)!.forEach((macros, f) => {
        const k = f * total + i
        m.kcal[k] += macros.kcal
        m.proteina_g[k] += macros.proteina_g
        m.carboidrato_g[k] += macros.carboidrato_g
        m.gordura_g[k] += macros.gordura_g
      })
    }
  })
  return m
}

// Todas as combinações do dia, sem deixar nenhuma de fora, cada uma com o fator que
// fecha a kcal dela. A primeira metade varia mais devagar: é a ordem do Banco, o
// último desempate. Juntar metades já somadas troca a soma de seis Opções por uma.
// O resultado é exato porque os macros são inteiros.
function combinar(template: readonly Refeicao[], kcal_meta: number): Combinacoes {
  const meio = Math.floor(template.length / 2)
  const a = somarMetade(template.slice(0, meio))
  const b = somarMetade(template.slice(meio))
  const total = a.total * b.total
  const kcal = new Float64Array(total)
  const proteina_g = new Float64Array(total)
  const carboidrato_g = new Float64Array(total)
  const gordura_g = new Float64Array(total)
  const distancia_do_fator = new Uint8Array(total)

  for (let i = 0, n = 0; i < a.total; i++) {
    for (let j = 0; j < b.total; j++, n++) {
      const passos = passosDaCombinacao(
        kcal_meta, a.kcal_fixa[i] + b.kcal_fixa[j], a.kcal_escalavel[i] + b.kcal_escalavel[j],
      )
      const ka = (passos - PASSOS_MIN) * a.total + i
      const kb = (passos - PASSOS_MIN) * b.total + j
      kcal[n] = a.kcal[ka] + b.kcal[kb]
      proteina_g[n] = a.proteina_g[ka] + b.proteina_g[kb]
      carboidrato_g[n] = a.carboidrato_g[ka] + b.carboidrato_g[kb]
      gordura_g[n] = a.gordura_g[ka] + b.gordura_g[kb]
      distancia_do_fator[n] = Math.abs(passos - PASSOS_POR_UNIDADE)
    }
  }

  // Só há dúvida na Refeição que mistura Opção não escalável com outras.
  const emDuvida = template.flatMap(({ opcoes }, r) => (opcoes.length > 1 && !opcoes.every(ehEscalavel) ? [r] : []))
  const mesmasNaoEscalaveis = (x: number, y: number) => emDuvida.every(r => {
    const [ox, oy] = [opcaoDa(template, x, r), opcaoDa(template, y, r)]
    return (ehEscalavel(ox) && ehEscalavel(oy)) || ox.id === oy.id
  })
  return { total, kcal, proteina_g, carboidrato_g, gordura_g, distancia_do_fator, mesmasNaoEscalaveis }
}

// A Opção da Refeição `r` na combinação de posição `n`: a última Refeição varia
// mais rápido, como os algarismos de um número.
function opcaoDa(template: readonly Refeicao[], n: number, r: number): OpcaoDeRefeicao {
  const depois = template.slice(r + 1).reduce((t, { opcoes }) => t * opcoes.length, 1)
  const { opcoes } = template[r]
  return opcoes[Math.floor(n / depois) % opcoes.length]
}

// Escolhe a combinação e o fator pelo critério do ADR-0027 (faixa de kcal,
// depois macros): uma Opção por Refeição, já escalada. Só depende das Opções e da
// ordem delas, nunca de id, nome ou horário da Refeição. Null = Refeição sem Opção.
export function escolherOpcoes(
  template: readonly Refeicao[],
  alvo: AlvoDoDia,
): readonly OpcaoDeRefeicao[] | null {
  const posicao = escolherCombinacao(combinar(template, alvo.kcal_meta), alvo)
  if (posicao < 0) return null
  const escolhidas = template.map((_, r) => opcaoDa(template, posicao, r))
  const kcalDe = (os: readonly OpcaoDeRefeicao[]) => os.reduce((soma, o) => soma + o.macros.kcal, 0)
  const passos = passosDaCombinacao(
    alvo.kcal_meta, kcalDe(escolhidas.filter(o => !ehEscalavel(o))), kcalDe(escolhidas.filter(ehEscalavel)),
  )
  return escolhidas.map(o => escalarOpcao(o, passos / PASSOS_POR_UNIDADE))
}

// As Refeições com UMA Opção cada. Sem escolha possível, o template como veio.
export function aplicarEscolha(
  template: readonly Refeicao[],
  escolha: readonly OpcaoDeRefeicao[] | null,
): readonly Refeicao[] {
  if (!escolha) return template
  return template.map((refeicao, i) => ({ ...refeicao, opcoes: [escolha[i]] }))
}

export function montarRefeicoes(
  template: readonly Refeicao[],
  alvo: AlvoDoDia,
): readonly Refeicao[] {
  return aplicarEscolha(template, escolherOpcoes(template, alvo))
}

// ─── Desvio do Perfil de Dia contra a meta ────────────────────────────────────
// Derivado do Plano (nada é gravado): soma das kcal previstas − meta.

export interface DesvioDoDia {
  readonly soma_kcal: number
  readonly desvio_kcal: number   // soma − meta (negativo = abaixo da meta)
  readonly desvio_pct: number    // desvio ÷ meta
  readonly fora_da_tolerancia: boolean
  // Plano gerado antes do fator de porção: nenhuma Opção traz `porcao`.
  readonly plano_antigo: boolean
  // Algum fator no limite: o Motor não pôde escalar mais. Falso em Plano antigo.
  readonly no_limite: boolean
  readonly limite: number | null // o fator-limite atingido (0,7 ou 1,5)
}

export function desvioDoDia(refeicoes: readonly Refeicao[], meta_kcal: number): DesvioDoDia {
  const opcoes = refeicoes.flatMap((r) => r.opcoes.slice(0, 1))
  const soma_kcal = opcoes.reduce((s, o) => s + o.macros.kcal, 0)
  const desvio_kcal = soma_kcal - meta_kcal
  const desvio_pct = meta_kcal > 0 ? desvio_kcal / meta_kcal : 0
  const noLimite = opcoes.find(
    (o) => ehEscalavel(o) && (o.porcao === PORCAO_MIN || o.porcao === PORCAO_MAX),
  )
  return {
    soma_kcal,
    desvio_kcal,
    desvio_pct,
    fora_da_tolerancia: Math.abs(desvio_pct) > TOLERANCIA_META,
    plano_antigo: opcoes.length > 0 && opcoes.every((o) => o.porcao === undefined),
    no_limite: noLimite !== undefined,
    limite: noLimite?.porcao ?? null,
  }
}
