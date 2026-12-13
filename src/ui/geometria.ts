// Geometria polar para os desenhos em SVG. Ângulos em graus; 0° aponta para a
// direita e cresce no sentido horário (eixo y do SVG).

export function ponto(cx: number, cy: number, r: number, graus: number): [number, number] {
  const rad = (graus * Math.PI) / 180
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

const fmt = ([x, y]: [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`

export function arco(cx: number, cy: number, r: number, de: number, ate: number): string {
  const arcoLongo = ate - de > 180 ? 1 : 0
  return `M${fmt(ponto(cx, cy, r, de))}A${r} ${r} 0 ${arcoLongo} 1 ${fmt(ponto(cx, cy, r, ate))}`
}

/** Segmento radial entre os raios r0 e r1. */
export function raio(cx: number, cy: number, r0: number, r1: number, graus: number): string {
  return `M${fmt(ponto(cx, cy, r0, graus))}L${fmt(ponto(cx, cy, r1, graus))}`
}
