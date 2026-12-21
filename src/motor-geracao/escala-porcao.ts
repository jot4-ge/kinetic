import type { Macros, OpcaoDeRefeicao, Refeicao } from "@/types"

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

// Fator ideal arredondado ao passo e limitado a [PORCAO_MIN, PORCAO_MAX].
// Dividir por inteiros mantém valores exatos (1,25 e não 1,2500000000000002).
export function arredondarPorcao(fator: number): number {
  const passos = Math.round(fator * PASSOS_POR_UNIDADE)
  const arredondado = passos / PASSOS_POR_UNIDADE
  return Math.min(PORCAO_MAX, Math.max(PORCAO_MIN, arredondado))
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

interface Candidata {
  readonly escolhidas: readonly OpcaoDeRefeicao[]
  readonly fator: number
  readonly soma_kcal: number
}

// Fator de uma combinação: o f que fecha (meta − kcal das não escaláveis) ÷
// soma das escaláveis, arredondado ao passo e limitado. Sem parte escalável
// não há o que escalar: fator 1.
function fatorDaCombinacao(escolhidas: readonly OpcaoDeRefeicao[], kcal_meta: number): number {
  let fixas = 0
  let escalaveis = 0
  for (const o of escolhidas) {
    if (ehEscalavel(o)) escalaveis += o.macros.kcal
    else fixas += o.macros.kcal
  }
  if (escalaveis <= 0) return 1
  return arredondarPorcao((kcal_meta - fixas) / escalaveis)
}

function avaliar(escolhidas: readonly OpcaoDeRefeicao[], kcal_meta: number): Candidata {
  const fator = fatorDaCombinacao(escolhidas, kcal_meta)
  // Soma real, com o arredondamento por Opção: é o que o Plano vai guardar.
  const soma_kcal = escolhidas.reduce((s, o) => s + escalarOpcao(o, fator).macros.kcal, 0)
  return { escolhidas, fator, soma_kcal }
}

// Determinismo: menor desvio; empate → menor |fator − 1|; empate → a primeira
// combinação na ordem de declaração do Banco (a enumeração é lexicográfica e só
// substitui por "estritamente melhor").
function melhorQue(a: Candidata, b: Candidata, kcal_meta: number): boolean {
  const da = Math.abs(a.soma_kcal - kcal_meta)
  const db = Math.abs(b.soma_kcal - kcal_meta)
  if (da !== db) return da < db
  return Math.abs(a.fator - 1) < Math.abs(b.fator - 1)
}

// Escolhe a combinação (uma Opção por Refeição) e o fator que minimizam
// |soma escalada − kcal_meta|, e devolve as Refeições com UMA Opção cada, já
// escalada. Enumeração completa: o maior perfil do Banco tem 144 combinações.
export function montarRefeicoes(
  template: readonly Refeicao[],
  kcal_meta: number,
): readonly Refeicao[] {
  const achado: { melhor: Candidata | null } = { melhor: null }
  const atual: OpcaoDeRefeicao[] = []

  const percorrer = (i: number): void => {
    if (i === template.length) {
      const candidata = avaliar([...atual], kcal_meta)
      if (!achado.melhor || melhorQue(candidata, achado.melhor, kcal_meta)) achado.melhor = candidata
      return
    }
    for (const opcao of template[i].opcoes) {
      atual.push(opcao)
      percorrer(i + 1)
      atual.pop()
    }
  }
  percorrer(0)

  const escolha = achado.melhor
  if (!escolha) return template
  return template.map((refeicao, i) => ({
    ...refeicao,
    opcoes: [escalarOpcao(escolha.escolhidas[i], escolha.fator)],
  }))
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
