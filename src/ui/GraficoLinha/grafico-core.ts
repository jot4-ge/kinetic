// Geometria do GraficoLinha (fase 5, Progresso): puro, sem React nem DOM.
// O componente só desenha o que sai daqui.

export interface PontoXY {
  readonly x: number
  readonly y: number
}

export interface DominioY {
  readonly min: number
  readonly max: number
  /** Valores com linha de grade e rótulo, de baixo para cima. */
  readonly marcas: readonly number[]
}

// Até 4 marcas inteiras; a faixa mínima é de 2 unidades, para uma série quase
// reta não virar uma serra (78,1 e 78,3 não podem ocupar a altura toda).
export function dominioY(valores: readonly number[], faixaMinima = 2): DominioY {
  if (valores.length === 0) return { min: 0, max: faixaMinima, marcas: [0, faixaMinima] }
  let lo = Math.floor(Math.min(...valores))
  let hi = Math.ceil(Math.max(...valores))
  if (hi - lo < faixaMinima) {
    const falta = faixaMinima - (hi - lo)
    lo -= Math.floor(falta / 2)
    hi = lo + Math.max(faixaMinima, hi - lo + Math.ceil(falta / 2))
  }
  const passo = Math.max(1, Math.ceil((hi - lo) / 3))
  const min = Math.floor(lo / passo) * passo
  const max = min + passo * Math.ceil((hi - min) / passo)
  const marcas: number[] = []
  for (let v = min; v <= max; v += passo) marcas.push(v)
  return { min, max, marcas }
}

export interface Area {
  readonly largura: number
  readonly altura: number
  readonly esquerda: number
  readonly direita: number
  readonly topo: number
  readonly base: number
}

export interface Escala {
  readonly x: (x: number) => number
  readonly y: (y: number) => number
}

// Domínio X de um só valor (um dia) cai no meio da área, sem dividir por zero.
export function escala(dominioX: readonly [number, number], dom: DominioY, area: Area): Escala {
  const [x0, x1] = dominioX
  const usavelX = area.largura - area.esquerda - area.direita
  const usavelY = area.altura - area.topo - area.base
  const faixaY = dom.max - dom.min || 1
  return {
    x: (x) => (x1 === x0 ? area.esquerda + usavelX / 2 : area.esquerda + ((x - x0) / (x1 - x0)) * usavelX),
    y: (y) => area.topo + (1 - (y - dom.min) / faixaY) * usavelY,
  }
}

const fmt = (n: number) => n.toFixed(1)

export function caminhoLinha(pontos: readonly PontoXY[]): string {
  return pontos.map((p, i) => `${i === 0 ? "M" : "L"}${fmt(p.x)} ${fmt(p.y)}`).join("")
}

/** Área sob a linha, fechada na base (ornamento: o dado é a linha). */
export function caminhoArea(pontos: readonly PontoXY[], baseY: number): string {
  if (pontos.length < 2) return ""
  const primeiro = pontos[0]
  const ultimo = pontos[pontos.length - 1]
  return `${caminhoLinha(pontos)}L${fmt(ultimo.x)} ${fmt(baseY)}L${fmt(primeiro.x)} ${fmt(baseY)}Z`
}
