import { cx } from "../cx"
import { Icone, type IconeNome } from "../Icone/Icone"
import { Simbolo } from "../Simbolo/Simbolo"
import "./Navegacao.css"

export interface ItemNavegacao {
  id: string
  rotulo: string
  icone: IconeNome
}

export interface NavegacaoProps {
  ativo: string
  onSelect?: (id: string) => void
  modo?: "barra" | "lateral"
  itens?: ItemNavegacao[]
  className?: string
}

const ITENS: ItemNavegacao[] = [
  { id: "hoje", rotulo: "Hoje", icone: "hoje" },
  { id: "semana", rotulo: "Semana", icone: "calendario" },
  { id: "progresso", rotulo: "Progresso", icone: "progresso" },
  { id: "perfil", rotulo: "Perfil", icone: "perfil" },
]

export function Navegacao({ ativo, onSelect, modo = "barra", itens = ITENS, className }: NavegacaoProps) {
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
            href={`#${item.id}`}
            className={cx("k-nav__item", estaAtivo && "is-ativo")}
            aria-current={estaAtivo ? "page" : undefined}
            onClick={(evento) => {
              evento.preventDefault()
              onSelect?.(item.id)
            }}
          >
            <Icone nome={item.icone} tamanho={22} />
            <span className="k-nav__rotulo">{item.rotulo}</span>
          </a>
        )
      })}
    </nav>
  )
}
