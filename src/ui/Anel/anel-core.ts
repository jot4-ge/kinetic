import { arco } from "../geometria"

// true = cumprida; "parcial" = em andamento (arco fixo); false = pendente;
// número em [0, 1] = fração cumprida (fase 5, Constância do Progresso): 0 vale
// pendente e 1 ou mais vale cumprida. null/undefined = a meta não se aplica.
export type EstadoAnel = true | "parcial" | false | number | null | undefined
export type Pilar = "refeicoes" | "treino" | "agua"
export type EstadosDoDia = Partial<Record<Pilar, EstadoAnel>>

const PILARES: { id: Pilar; cor: string; nome: string }[] = [
  { id: "refeicoes", cor: "var(--pilar-refeicoes)", nome: "Refeições" },
  { id: "treino", cor: "var(--pilar-treino)", nome: "Treino" },
  { id: "agua", cor: "var(--pilar-agua)", nome: "Água" },
]

// Fração do arco preenchida quando a meta está em andamento.
const FRACAO_PARCIAL = 0.55
const FOLGA_GRAUS = 26

/** "circulo" é a volta completa: um arco SVG de 360° não desenha nada. */
export type Traco = { tipo: "arco"; d: string } | { tipo: "circulo" }

export interface Segmento {
  pilar: Pilar
  cor: string
  trilha: Traco
  preenchimento: Traco | null
}

const pilaresAtivos = (estados: EstadosDoDia) =>
  PILARES.filter(({ id }) => estados[id] !== null && estados[id] !== undefined)

export function segmentosDoAnel(estados: EstadosDoDia, centro: number, r: number): Segmento[] {
  const ativos = pilaresAtivos(estados)
  const vao = 360 / (ativos.length || 1)
  const folga = ativos.length > 1 ? FOLGA_GRAUS : 0

  return ativos.map(({ id, cor }, i) => {
    const de = -90 + i * vao + folga / 2
    const ate = -90 + (i + 1) * vao - folga / 2
    const inteiro: Traco =
      ativos.length === 1 ? { tipo: "circulo" } : { tipo: "arco", d: arco(centro, centro, r, de, ate) }
    const estado = estados[id]
    let preenchimento: Traco | null = null
    if (estado === true) preenchimento = inteiro
    if (estado === "parcial") {
      preenchimento = { tipo: "arco", d: arco(centro, centro, r, de, de + (ate - de) * FRACAO_PARCIAL) }
    }
    if (typeof estado === "number" && estado > 0) {
      if (estado >= 1) preenchimento = inteiro
      else {
        // Uma meta só: a trilha é o círculo inteiro, e a fração vai do topo.
        const [ini, fim] = ativos.length === 1 ? [-90, 270] : [de, ate]
        preenchimento = { tipo: "arco", d: arco(centro, centro, r, ini, ini + (fim - ini) * estado) }
      }
    }
    return { pilar: id, cor, trilha: inteiro, preenchimento }
  })
}

export function descricaoDoAnel(
  estados: EstadosDoDia,
  { numero, hoje, selecionado }: { numero?: number; hoje?: boolean; selecionado?: boolean } = {},
): string {
  const metas = pilaresAtivos(estados)
    .map(({ id, nome }) => {
      const s = estados[id]
      if (typeof s === "number") return `${nome}: ${Math.round(Math.min(1, Math.max(0, s)) * 100)}%`
      return `${nome}: ${s === true ? "cumprido" : s === "parcial" ? "em andamento" : "pendente"}`
    })
    .join(", ")
  const marcas = [hoje && "hoje", selecionado && "selecionado"].filter(Boolean).join(", ")
  return [numero != null ? `Dia ${numero}` : "", marcas, metas].filter(Boolean).join(". ")
}
