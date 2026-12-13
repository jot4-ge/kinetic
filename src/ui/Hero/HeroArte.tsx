// Arte do Hero: mármore com veios, luz e o símbolo gravado. Decorativa. Os
// tokens --hero-* acompanham o tema.

import { useId, type CSSProperties } from "react"
import { SimboloDesenho } from "../Simbolo/SimboloDesenho"

export type EstadoHero = "treino" | "descanso" | "cumprido"

const VEIOS: Record<EstadoHero, { veio: string; brilho: string; forca: number }> = {
  treino: { veio: "var(--hero-veio-1)", brilho: "var(--hero-brilho-1)", forca: 0.3 },
  descanso: { veio: "var(--hero-veio-2)", brilho: "var(--hero-brilho-2)", forca: 0.26 },
  cumprido: { veio: "var(--hero-veio-3)", brilho: "var(--hero-brilho-3)", forca: 0.42 },
}

const VEIO_A = "M-20 44C70 74 128 22 206 118S330 150 420 262"
const VEIO_B = "M-10 196C60 160 142 214 232 192S344 234 412 204"

export function HeroArte({ estado, compacto }: { estado: EstadoHero; compacto: boolean }) {
  const id = useId()
  const { veio, brilho, forca } = VEIOS[estado]
  const fundo = `${id}fundo`
  const luz = `${id}luz`
  const feixe = `${id}feixe`
  const desfoque = `${id}desfoque`

  return (
    <svg
      className="k-hero__arte"
      width="100%"
      height="100%"
      viewBox={compacto ? "0 70 390 128" : "0 0 390 324"}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fundo} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--hero-fundo-1)" />
          <stop offset="1" stopColor="var(--hero-fundo-2)" />
        </linearGradient>
        <radialGradient id={luz} cx=".8" cy=".12" r=".75">
          <stop offset="0" stopColor={brilho} stopOpacity={forca} />
          <stop offset=".55" stopColor={brilho} stopOpacity=".06" />
          <stop offset="1" stopColor={brilho} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={feixe} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".10" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={desfoque}>
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <rect width="390" height="340" fill={`url(#${fundo})`} />
      <g fill="none" strokeLinecap="round">
        <g filter={`url(#${desfoque})`} stroke={veio} opacity=".16">
          <path d={VEIO_A} strokeWidth="5" />
          <path d={VEIO_B} strokeWidth="4" />
        </g>
        <g stroke={veio}>
          <path d={VEIO_A} strokeWidth="1.2" opacity=".42" />
          <path d="M120 58C150 92 170 82 192 132" strokeWidth=".8" opacity=".3" />
          <path d={VEIO_B} strokeWidth=".9" opacity=".28" />
          <path d="M204 -10C236 40 222 92 274 142" strokeWidth=".7" opacity=".26" />
          <path d="M60 300C110 270 160 290 214 250" strokeWidth=".7" opacity=".2" />
        </g>
        <g stroke="var(--hero-veio-fino)">
          <path d="M30 -10C80 60 60 120 130 170S200 250 190 340" strokeWidth=".6" opacity=".09" />
          <path d="M300 -10C280 60 340 110 320 190" strokeWidth=".6" opacity=".08" />
        </g>
      </g>
      <rect width="390" height="340" fill={`url(#${luz})`} />
      <polygon points="230,-10 330,-10 150,350 40,350" fill={`url(#${feixe})`} opacity=".7" />
      <g
        transform="translate(168 40) scale(3.5)"
        style={{ "--k-sim": veio, "--k-sim-fundo": "var(--hero-fundo-1)" } as CSSProperties}
        opacity=".14"
      >
        <SimboloDesenho />
      </g>
    </svg>
  )
}
