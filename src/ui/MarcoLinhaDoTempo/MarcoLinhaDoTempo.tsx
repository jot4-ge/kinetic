import type { ReactNode } from "react"
import { cx } from "../cx"
import "./MarcoLinhaDoTempo.css"

// Um marco da linha do tempo (Eras, fase 6b): o ponto (ouro cheio no atual,
// contorno nos demais) e o fio até o marco seguinte, ao lado do conteúdo.
// É um <li>: vai dentro de uma <ol>, para a ordem existir para o leitor de
// tela sem depender do desenho. O último marco não tem fio.
export interface MarcoLinhaDoTempoProps {
  atual?: boolean
  children: ReactNode
  className?: string
}

export function MarcoLinhaDoTempo({ atual, children, className }: MarcoLinhaDoTempoProps) {
  return (
    <li className={cx("k-marco", atual && "is-atual", className)}>
      <span className="k-marco__trilho" aria-hidden="true">
        <span className="k-marco__ponto" />
      </span>
      <div className="k-marco__conteudo">{children}</div>
    </li>
  )
}
