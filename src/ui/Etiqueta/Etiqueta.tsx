import type { ReactNode } from "react"
import { cx } from "../cx"
import "./Etiqueta.css"

export interface EtiquetaProps {
  tom?: "ouro" | "azul" | "neutra"
  children: ReactNode
  className?: string
}

export function Etiqueta({ tom = "ouro", children, className }: EtiquetaProps) {
  return <span className={cx("ui-etiqueta", "k-etiqueta", `k-etiqueta--${tom}`, className)}>{children}</span>
}
