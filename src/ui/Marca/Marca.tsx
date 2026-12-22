import type { ReactNode } from "react"
import { cx } from "../cx"
import { Icone, type IconeNome } from "../Icone/Icone"
import "./Marca.css"

// Chip de informação (fase 6b): só mostra, não é botão. No Diário: atividade
// livre (ouro, como na Semana), peso (neutra) e o jiu-jítsu de Registro
// antigo (tracejada: dado de leitura, sem ação).
export interface MarcaProps {
  icone?: IconeNome
  tom?: "ouro" | "neutra"
  /** Borda tracejada (ex.: "Jiu-jítsu · registro anterior"). */
  tracejada?: boolean
  children: ReactNode
  className?: string
}

export function Marca({ icone, tom = "neutra", tracejada, children, className }: MarcaProps) {
  return (
    <span className={cx("k-marca", `k-marca--${tom}`, tracejada && "k-marca--tracejada", className)}>
      {icone ? <Icone nome={icone} tamanho={14} className="k-marca__icone" /> : null}
      <span>{children}</span>
    </span>
  )
}
