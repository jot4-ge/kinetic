import type { ReactNode } from "react"
import { cx } from "../cx"
import { Icone } from "../Icone/Icone"
import { Simbolo } from "../Simbolo/Simbolo"
import { HeroArte, type EstadoHero } from "./HeroArte"
import "./Hero.css"

export interface HeroProps {
  estado?: EstadoHero
  /** Versão baixa, usada ao rolar. */
  compacto?: boolean
  /** Texto, ou um nó (ex.: a trilha "Perfil › Diário" com link, fase 6b). */
  eyebrow?: ReactNode
  titulo: string
  subtitulo?: string
  /** Substitui o avatar. */
  acao?: ReactNode
  /** Encaixe à direita do texto, no pé do Hero (ex.: o seletor de período do
   *  Progresso no PC). A tela decide em que formato ele aparece. */
  extra?: ReactNode
  className?: string
}

export function Hero({
  estado = "treino",
  compacto = false,
  eyebrow,
  titulo,
  subtitulo,
  acao,
  extra,
  className,
}: HeroProps) {
  return (
    <div className={cx("k-hero", compacto && "k-hero--compacto", className)}>
      <div className="k-hero__fundo">
        <HeroArte estado={estado} compacto={compacto} />
      </div>
      <div className="k-hero__veu" />
      <header className="k-hero__topo">
        <span className="k-hero__marca">
          <Simbolo tamanho={30} sobreHero />
          <span className="ui-wordmark">KINETIC</span>
        </span>
        {acao ?? (
          <span className="k-hero__avatar" aria-hidden="true">
            <Icone nome="perfil" tamanho={22} />
          </span>
        )}
      </header>
      <div className="k-hero__texto">
        {compacto ? (
          <div className="k-hero__linha">
            <h1 className="k-hero__titulo">{titulo}</h1>
            <span className="ui-etiqueta k-hero__eyebrow">{eyebrow}</span>
          </div>
        ) : (
          <>
            <div className="ui-etiqueta k-hero__eyebrow">{eyebrow}</div>
            <h1 className="k-hero__titulo">{titulo}</h1>
            {subtitulo ? <div className="k-hero__sub">{subtitulo}</div> : null}
          </>
        )}
      </div>
      {extra ? <div className="k-hero__extra">{extra}</div> : null}
    </div>
  )
}
