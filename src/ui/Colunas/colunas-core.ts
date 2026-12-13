// Altura em px da área das colunas: 100% de aderência.
const ALTURA_TOTAL = 112
// Da base do componente até o topo de uma coluna há, além da altura: o rótulo
// (line-height em Colunas.css), o gap (--ui-space-1) e os 8px de capitel e base
// que o SVG soma à altura.
const ALTURA_ROTULO = 16
const GAP = 4
const EXTRA_DO_SVG = 8
const ESPESSURA_LINHA = 1

export interface DadoColuna {
  valor: number
  rotulo: string
  /** Período em andamento: ainda muda. */
  atual?: boolean
  selecionado?: boolean
}

export const alturaDaColuna = (valor: number) => Math.round((valor / 100) * ALTURA_TOTAL)

/** `bottom` da linha de meta: o topo dela coincide com o de uma coluna nesse valor. */
export const posicaoDaMeta = (meta: number) =>
  ALTURA_ROTULO + GAP + alturaDaColuna(meta) + EXTRA_DO_SVG - ESPESSURA_LINHA

export function descricaoDasColunas(titulo: string, dados: DadoColuna[], meta: number): string {
  const colunas = dados.map((d) => {
    const marcas = [d.atual && "atual", d.selecionado && "selecionado"].filter(Boolean).join(", ")
    return `${d.rotulo} ${d.valor}%${marcas ? ` (${marcas})` : ""}`
  })
  return `${titulo}: ${colunas.join("; ")}. Meta ${meta}%.`
}
