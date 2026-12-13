import { useId } from "react"
import { cx } from "../cx"
import { descricaoDoArco, marcaDoRitmo, marcasDoArco, progressoDoArco, trilhaDoArco } from "./arco-core"
import "./Arco.css"

export interface ArcoProps {
  /** 0 a 1. */
  valor: number
  /** Ritmo esperado do dia, 0 a 1. */
  ritmo?: number
  numero?: string | number
  legenda?: string
  /** Troca o número por um check. */
  concluido?: boolean
  tamanho?: number
  rotulo?: string
  className?: string
}

export function Arco({ valor, ritmo, numero, legenda, concluido, tamanho = 170, rotulo, className }: ArcoProps) {
  const id = useId()
  // Com o check, número e legenda não aparecem e não são anunciados.
  const descricao = descricaoDoArco(valor, concluido ? { rotulo } : { rotulo, numero, legenda })
  return (
    <svg
      className={cx("k-arco", className)}
      width={tamanho}
      height={(150 * tamanho) / 170}
      viewBox="0 0 170 150"
      role="img"
      aria-label={descricao}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--ouro-grad-1)" />
          <stop offset="1" stopColor="var(--ouro-grad-2)" />
        </linearGradient>
      </defs>
      {marcasDoArco(valor).map((m, i) => (
        <path
          key={i}
          d={m.d}
          stroke={m.acesa ? "var(--accent)" : "var(--text-muted)"}
          strokeWidth={m.maior ? 1.6 : 1}
          opacity={m.acesa ? 1 : 0.35}
        />
      ))}
      <path d={trilhaDoArco()} fill="none" stroke="var(--border-hairline)" strokeWidth={9} strokeLinecap="round" />
      <path d={progressoDoArco(valor)} fill="none" stroke={`url(#${id})`} strokeWidth={9} strokeLinecap="round" />
      {ritmo != null ? (
        <path d={marcaDoRitmo(ritmo)} stroke="var(--text)" strokeWidth={2.2} strokeLinecap="round" />
      ) : null}
      {concluido ? (
        <path
          d="M66 82l14 14 26-30"
          stroke="var(--accent)"
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <text x={85} y={86} textAnchor="middle" className="k-arco__num">
            {numero}
          </text>
          {legenda ? (
            <text x={85} y={105} textAnchor="middle" className="k-arco__leg">
              {legenda}
            </text>
          ) : null}
        </>
      )}
    </svg>
  )
}
