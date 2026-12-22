import type { MouseEvent, ReactNode } from "react"
import { cx } from "../cx"
import "./LinhaDia.css"

// Uma linha de dia (Diário, fase 6b): anel, título (data) com etiqueta, valor
// à direita (aderência), detalhe em mono e, abaixo, as marcas (chips). Com
// href é um link de linha inteira (alvo de 44px no mínimo); sem href, só texto.
//
// O anel recebe um nome acessível próprio (rotuloAnel, "Dia 9: refeições 5 de
// 5, treino feito, água 80%"): o invólucro tem role="img" e o desenho dentro
// dele (o Anel, que tem o seu próprio nome) fica fora da árvore de
// acessibilidade, para o leitor de tela não ouvir os dois.
export interface LinhaDiaProps {
  anel: ReactNode
  rotuloAnel: string
  titulo: ReactNode
  etiqueta?: ReactNode
  valor?: ReactNode
  /** O valor em ouro (aderência); sem isso, em cor suave. */
  valorDestaque?: boolean
  detalhe?: ReactNode
  marcas?: ReactNode
  href?: string
  /** Intercepta o clique simples (navegação do app); Ctrl/Shift/meio passam. */
  onSelect?: () => void
  /** Atributo data-data, para a tela achar a linha (foco ao voltar). */
  data?: string
  className?: string
}

export function LinhaDia({
  anel, rotuloAnel, titulo, etiqueta, valor, valorDestaque, detalhe, marcas, href, onSelect, data, className,
}: LinhaDiaProps) {
  const conteudo = (
    <>
      <span className="k-linha-dia__anel" role="img" aria-label={rotuloAnel}>
        <span className="k-linha-dia__anel-desenho" aria-hidden="true">
          {anel}
        </span>
      </span>
      <span className="k-linha-dia__corpo">
        <span className="k-linha-dia__topo">
          <span className="k-linha-dia__titulo">{titulo}</span>
          {etiqueta ? <span className="k-linha-dia__etiqueta">{etiqueta}</span> : null}
          {valor != null ? (
            <span className={cx("k-linha-dia__valor", valorDestaque && "is-destaque")}>{valor}</span>
          ) : null}
        </span>
        {detalhe ? <span className="k-linha-dia__detalhe">{detalhe}</span> : null}
        {marcas ? <span className="k-linha-dia__marcas">{marcas}</span> : null}
      </span>
    </>
  )
  if (!href) {
    return (
      <div className={cx("k-linha-dia", className)} data-data={data}>
        {conteudo}
      </div>
    )
  }
  const aoClicar = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onSelect || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onSelect()
  }
  return (
    <a href={href} className={cx("k-linha-dia", "is-link", className)} data-data={data} onClick={aoClicar}>
      {conteudo}
    </a>
  )
}
