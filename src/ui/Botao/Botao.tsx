import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cx } from "../cx"
import { Icone, type IconeNome } from "../Icone/Icone"
import "./Botao.css"

interface BotaoBase extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: "primario" | "secundario" | "fantasma"
  /** Largura total, 52px. */
  grande?: boolean
}

// Botão só com ícone exige `rotulo`.
export type BotaoProps = BotaoBase &
  (
    | { children: NonNullable<ReactNode>; icone?: IconeNome; rotulo?: string }
    | { children?: undefined; icone: IconeNome; rotulo: string }
  )

export function Botao({
  variante = "primario",
  icone,
  rotulo,
  grande,
  children,
  className,
  ...props
}: BotaoProps) {
  return (
    <button
      type="button"
      className={cx(
        "k-botao",
        `k-botao--${variante}`,
        grande && "k-botao--grande",
        !!rotulo && !children && "k-botao--icone",
        className,
      )}
      aria-label={rotulo}
      {...props}
    >
      {icone ? <Icone nome={icone} tamanho={18} /> : null}
      {children}
    </button>
  )
}
