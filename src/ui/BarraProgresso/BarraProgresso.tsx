import { cx } from "../cx"
import { percentualDaBarra } from "./barra-core"
import "./BarraProgresso.css"

export interface BarraProgressoProps {
  valor: number
  max?: number
  rotulo?: string
  unidade?: string
  /** Use var(--pilar-agua) ou var(--pilar-treino) para o pilar. */
  cor?: string
  className?: string
}

export function BarraProgresso({ valor, max = 100, rotulo, unidade, cor, className }: BarraProgressoProps) {
  const percentual = percentualDaBarra(valor, max)
  return (
    <div className={cx("k-barra", className)}>
      <div className="k-barra__texto">
        <span>{rotulo}</span>
        <span className="k-barra__valores">
          <b>{valor}</b>
          {` / ${max}${unidade ? ` ${unidade}` : ""} · ${percentual}%`}
        </span>
      </div>
      <div
        className="k-barra__trilha"
        role="progressbar"
        aria-valuenow={valor}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={rotulo ?? "Progresso"}
      >
        <div className="k-barra__preenchimento" style={{ width: `${percentual}%`, background: cor }} />
      </div>
    </div>
  )
}
