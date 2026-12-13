import { cx } from "../cx"
import "./Numero.css"

export interface NumeroProps {
  rotulo: string
  valor: string | number
  unidade?: string
  onMenos?: () => void
  onMais?: () => void
  className?: string
}

export function Numero({ rotulo, valor, unidade, onMenos, onMais, className }: NumeroProps) {
  return (
    <div className={cx("k-numero", className)}>
      <div className="k-numero__corpo">
        <span className="k-numero__rotulo">{rotulo}</span>
        <span className="k-numero__linha">
          <span className="k-numero__valor">{valor}</span>
          {unidade ? <span className="k-numero__unidade">{unidade}</span> : null}
        </span>
      </div>
      <button type="button" className="k-numero__btn" aria-label={`Diminuir ${rotulo}`} onClick={onMenos}>
        −
      </button>
      <button type="button" className="k-numero__btn" aria-label={`Aumentar ${rotulo}`} onClick={onMais}>
        +
      </button>
    </div>
  )
}
