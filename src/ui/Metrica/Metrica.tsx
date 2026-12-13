import { cx } from "../cx"
import "./Metrica.css"

export interface MetricaProps {
  rotulo: string
  valor: string | number
  unidade?: string
  nota?: string
  /** Ouro, só para a métrica-chave da tela. */
  destaque?: boolean
  className?: string
}

export function Metrica({ rotulo, valor, unidade, nota, destaque, className }: MetricaProps) {
  return (
    <div className={cx("k-metrica", destaque && "k-metrica--destaque", className)}>
      <span className="k-metrica__rotulo">{rotulo}</span>
      <span className="k-metrica__linha">
        <span className="k-metrica__valor">{valor}</span>
        {unidade ? <span className="k-metrica__unidade">{unidade}</span> : null}
      </span>
      {nota ? <span className="k-metrica__nota">{nota}</span> : null}
    </div>
  )
}
