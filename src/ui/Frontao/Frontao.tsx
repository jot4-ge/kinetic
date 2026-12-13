import type { ReactNode } from "react"
import { cx } from "../cx"
import "./Frontao.css"

export interface FrontaoProps {
  nivel?: "tela" | "secao"
  /** Troca a tag; o padrão é h1 (tela) ou h2 (seção). */
  como?: "h1" | "h2" | "h3" | "h4" | "div"
  children: ReactNode
  className?: string
}

export function Frontao({ nivel = "tela", como, children, className }: FrontaoProps) {
  const Tag = como ?? (nivel === "tela" ? "h1" : "h2")
  return (
    <Tag className={cx("k-frontao", `k-frontao--${nivel}`, className)}>
      <span className="k-frontao__texto">{children}</span>
      <span className="k-frontao__filete" aria-hidden="true" />
    </Tag>
  )
}
