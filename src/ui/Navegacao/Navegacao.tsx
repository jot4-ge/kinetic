import type { ReactNode } from "react"
import { cx } from "../cx"
import { Icone, type IconeNome } from "../Icone/Icone"
import { Simbolo } from "../Simbolo/Simbolo"
import "./Navegacao.css"

export interface ItemNavegacao {
  id: string
  rotulo: string
  icone: IconeNome
  /** Endereço real do destino; sem ele, `#id`. */
  href?: string
}

export interface NavegacaoProps {
  ativo: string
  /** Com ele, o clique simples é interceptado (roteamento do app); clique com
   *  modificador (nova aba, nova janela) segue o href. */
  onSelect?: (id: string) => void
  modo?: "barra" | "lateral"
  itens?: ItemNavegacao[]
  /** Só na lateral: conteúdo no pé da barra (cartão do usuário, por exemplo). */
  rodape?: ReactNode
  className?: string
}

const ITENS: ItemNavegacao[] = [
  { id: "hoje", rotulo: "Hoje", icone: "hoje" },
  { id: "semana", rotulo: "Semana", icone: "calendario" },
  { id: "progresso", rotulo: "Progresso", icone: "progresso" },
  { id: "perfil", rotulo: "Perfil", icone: "perfil" },
]

export function Navegacao({ ativo, onSelect, modo = "barra", itens = ITENS, rodape, className }: NavegacaoProps) {
  return (
    <nav className={cx("k-nav", `k-nav--${modo}`, className)} aria-label="Principal">
      {modo === "lateral" ? (
        <span className="k-nav__marca">
          <Simbolo tamanho={34} />
          <span className="ui-wordmark">KINETIC</span>
        </span>
      ) : null}
      {itens.map((item) => {
        const estaAtivo = item.id === ativo
        return (
          <a
            key={item.id}
            href={item.href ?? `#${item.id}`}
            className={cx("k-nav__item", estaAtivo && "is-ativo")}
            aria-current={estaAtivo ? "page" : undefined}
            onClick={(evento) => {
              if (!onSelect) return
              if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.button !== 0) return
              evento.preventDefault()
              onSelect(item.id)
            }}
          >
            <Icone nome={item.icone} tamanho={22} />
            <span className="k-nav__rotulo">{item.rotulo}</span>
          </a>
        )
      })}
      {modo === "lateral" && rodape ? <div className="k-nav__rodape">{rodape}</div> : null}
    </nav>
  )
}
