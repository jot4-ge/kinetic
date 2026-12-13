import { cx } from "../cx"
import "./Copos.css"

export interface CoposProps {
  cheios: number
  total?: number
  className?: string
}

export function Copos({ cheios, total = 11, className }: CoposProps) {
  return (
    <div className={cx("k-copos", className)} role="img" aria-label={`${cheios} de ${total} copos`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx("k-copo", i < cheios && "is-cheio")} />
      ))}
    </div>
  )
}
