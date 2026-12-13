import { cx } from "../cx"
import { SimboloDesenho } from "./SimboloDesenho"
import "./Simbolo.css"

export interface SimboloProps {
  tamanho?: number
  /** Usa as cores do mármore do Hero. */
  sobreHero?: boolean
  /** Sem rótulo o símbolo é decorativo. */
  rotulo?: string
  className?: string
}

export function Simbolo({ tamanho = 32, sobreHero, rotulo, className }: SimboloProps) {
  return (
    <svg
      className={cx("k-simbolo", sobreHero && "k-simbolo--hero", className)}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 64 64"
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
    >
      <SimboloDesenho />
    </svg>
  )
}
