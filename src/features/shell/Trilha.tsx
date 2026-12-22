// Trilha do segundo nível no PC (fase 6b, ADR-0025): "Perfil › Diário · …",
// com "Perfil" como link, dentro de <nav aria-label="Trilha">. Vai no eyebrow
// do Hero; no celular o Hero é compacto e tem o Voltar no lugar.

import type { ReactNode } from "react"
import { Link } from "react-router-dom"

export interface TrilhaProps {
  /** O caminho até a tela atual: [{ rotulo, para? }], o último sem link. */
  passos: readonly { rotulo: string; para?: string; state?: unknown }[]
  /** Complemento depois da tela atual ("· Dezembro 2026"). */
  complemento?: ReactNode
}

export function Trilha({ passos, complemento }: TrilhaProps) {
  return (
    <nav aria-label="Trilha" className="trilha">
      <ol className="trilha__lista">
        {passos.map((p, i) => {
          const ultimo = i === passos.length - 1
          return (
            <li key={p.rotulo} className="trilha__passo">
              {p.para && !ultimo ? (
                <Link to={p.para} state={p.state} className="trilha__link">
                  {p.rotulo}
                </Link>
              ) : (
                <span aria-current={ultimo ? "page" : undefined}>{p.rotulo}</span>
              )}
              {ultimo ? null : (
                <span className="trilha__sep" aria-hidden="true">
                  ›
                </span>
              )}
            </li>
          )
        })}
        {complemento ? (
          <li className="trilha__passo trilha__complemento">
            <span aria-hidden="true">·</span>
            {complemento}
          </li>
        ) : null}
      </ol>
    </nav>
  )
}
