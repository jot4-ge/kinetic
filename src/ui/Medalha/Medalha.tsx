import { useId } from "react"
import { cx } from "../cx"
import "./Medalha.css"

export interface MedalhaProps {
  /** "colunas", "coluna", "recorde" ou um texto curto. */
  glifo?: string
  rotulo: string
  detalhe?: string
  conquistada?: boolean
  tamanho?: number
  className?: string
}

function Glifo({ glifo }: { glifo?: string }) {
  if (glifo === "colunas") {
    return (
      <g fill="currentColor">
        <rect x="25" y="22" width="4" height="18" />
        <rect x="30" y="18" width="4" height="22" />
        <rect x="35" y="14" width="4" height="26" />
        <rect x="23" y="41" width="18" height="2" />
      </g>
    )
  }
  // Coluna clássica (fase 6a, Perfil): ábaco, capitel com volutas, fuste com
  // caneluras e base em dois degraus — dentro do círculo interno (r = 23).
  if (glifo === "coluna") {
    return (
      <g fill="currentColor" data-glifo="coluna">
        <rect x="21.5" y="16.5" width="21" height="2.5" rx="0.6" />
        <rect x="25" y="19" width="14" height="2.6" />
        <circle cx="24.6" cy="21" r="2.2" />
        <circle cx="39.4" cy="21" r="2.2" />
        <rect x="26.6" y="23" width="2.6" height="18" />
        <rect x="30.7" y="23" width="2.6" height="18" />
        <rect x="34.8" y="23" width="2.6" height="18" />
        <rect x="25" y="41" width="14" height="2.2" />
        <rect x="22" y="43.2" width="20" height="3" rx="0.6" />
      </g>
    )
  }
  if (glifo === "recorde") {
    return (
      <>
        <path d="M32 16L44 38H20Z" fill="currentColor" />
        <rect x="20" y="41" width="24" height="3" fill="currentColor" />
      </>
    )
  }
  return (
    <text x="32" y="40" textAnchor="middle" className="k-medalha__num" fill="currentColor">
      {glifo}
    </text>
  )
}

export function Medalha({ glifo, rotulo, detalhe, conquistada = true, tamanho = 50, className }: MedalhaProps) {
  const id = useId()
  return (
    <div className={cx("k-medalha", !conquistada && "is-bloqueada", className)}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--ouro-grad-2)" />
            <stop offset="1" stopColor="var(--ouro-grad-1)" />
          </linearGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="var(--bg)"
          stroke={conquistada ? `url(#${id})` : "var(--border-hairline)"}
          strokeWidth="3"
          strokeDasharray={conquistada ? undefined : "3 4"}
        />
        <circle
          cx="32"
          cy="32"
          r="23"
          fill="var(--ouro-tint)"
          stroke="var(--border-hairline)"
          opacity={conquistada ? 1 : 0.5}
        />
        <g style={{ color: conquistada ? "var(--accent)" : "var(--text-muted)" }}>
          <Glifo glifo={glifo} />
        </g>
      </svg>
      <span className="k-medalha__rotulo">{rotulo}</span>
      {detalhe ? <span className="k-medalha__detalhe">{detalhe}</span> : null}
      {conquistada ? null : <span className="visualmente-oculto">bloqueada</span>}
    </div>
  )
}
