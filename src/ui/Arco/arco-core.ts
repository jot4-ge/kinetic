// Medalhão de 240°, de 150° a 390°, num viewBox 170×150.

import { arco, raio } from "../geometria"

export const CENTRO = { x: 85, y: 84 }
const R = 60
const INICIO = 150
const ABERTURA = 240
const TOTAL_MARCAS = 25

export const limitar = (valor: number) => Math.max(0, Math.min(1, valor))

/** Diz o percentual e, se houver, o que está escrito no centro. */
export function descricaoDoArco(
  valor: number,
  { rotulo, numero, legenda }: { rotulo?: string; numero?: string | number; legenda?: string } = {},
): string {
  const percentual = `${Math.round(limitar(valor) * 100)}%`
  const centro = [numero, legenda].filter((parte) => parte != null && parte !== "").join(" ")
  return [rotulo ? `${rotulo}: ${percentual}` : percentual, centro].filter(Boolean).join(", ")
}

export interface Marca {
  d: string
  acesa: boolean
  maior: boolean
}

export function marcasDoArco(valor: number): Marca[] {
  const v = limitar(valor)
  return Array.from({ length: TOTAL_MARCAS }, (_, i) => {
    const maior = i % 6 === 0
    return {
      d: raio(CENTRO.x, CENTRO.y, R + 9, R + (maior ? 13 : 11.5), INICIO + (ABERTURA / (TOTAL_MARCAS - 1)) * i),
      acesa: i / (TOTAL_MARCAS - 1) <= v,
      maior,
    }
  })
}

export const trilhaDoArco = () => arco(CENTRO.x, CENTRO.y, R, INICIO, INICIO + ABERTURA)

// Mínimo de 0.001 para o zero ainda mostrar o ponto da ponta arredondada.
export const progressoDoArco = (valor: number) =>
  arco(CENTRO.x, CENTRO.y, R, INICIO, INICIO + ABERTURA * Math.max(limitar(valor), 0.001))

export const marcaDoRitmo = (ritmo: number) =>
  raio(CENTRO.x, CENTRO.y, R - 8, R + 7, INICIO + ABERTURA * ritmo)
