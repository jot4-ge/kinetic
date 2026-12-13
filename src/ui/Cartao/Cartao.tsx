import type { ReactNode } from "react"
import { cx } from "../cx"
import { Frontao } from "../Frontao/Frontao"
import "./Cartao.css"

export interface CartaoProps {
  variante?: "padrao" | "destaque" | "treino" | "livre"
  /** Vira um Frontão de seção. */
  titulo?: string
  /** Sombra, para o cartão que sobe sobre o Hero. */
  sobreposto?: boolean
  como?: "section" | "div" | "article" | "aside" | "li"
  children?: ReactNode
  className?: string
}

export function Cartao({
  variante = "padrao",
  titulo,
  sobreposto,
  como: Tag = "section",
  children,
  className,
}: CartaoProps) {
  return (
    <Tag className={cx("k-cartao", `k-cartao--${variante}`, sobreposto && "k-cartao--sobreposto", className)}>
      {titulo ? <Frontao nivel="secao">{titulo}</Frontao> : null}
      {children}
    </Tag>
  )
}
