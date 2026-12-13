import { cx } from "../cx"
import { Icone } from "../Icone/Icone"
import "./Marcadores.css"

export interface MarcadoresProps {
  feitos: number
  total?: number
  className?: string
}

export function Marcadores({ feitos, total = 5, className }: MarcadoresProps) {
  return (
    <div className={cx("k-marcadores", className)} role="img" aria-label={`${feitos} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx("k-marcador", i < feitos && "is-feito")}>
          {i < feitos ? <Icone nome="check" tamanho={10} /> : null}
        </span>
      ))}
    </div>
  )
}
