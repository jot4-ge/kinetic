import { cx } from "../cx"
import { Icone, type IconeNome } from "../Icone/Icone"
import "./LinhaNavegacao.css"

// Linha de lista de navegação (fase 6a, Perfil): ícone num quadrado de ouro
// claro, título, linha de apoio e seta. É um link de verdade (href), como os
// itens da Navegacao: com onSelect, o clique simples vai para o roteamento do
// app e o clique com modificador (nova aba, nova janela) segue o href.
// Para listas, use dentro de <ul> com `como="li"` em cada item.

export interface LinhaNavegacaoProps {
  href: string
  titulo: string
  apoio?: string
  icone: IconeNome
  onSelect?: () => void
  className?: string
}

export function LinhaNavegacao({ href, titulo, apoio, icone, onSelect, className }: LinhaNavegacaoProps) {
  return (
    <a
      href={href}
      className={cx("k-linha-nav", className)}
      onClick={(evento) => {
        if (!onSelect) return
        if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.button !== 0) return
        evento.preventDefault()
        onSelect()
      }}
    >
      <span className="k-linha-nav__icone" aria-hidden="true">
        <Icone nome={icone} tamanho={20} />
      </span>
      <span className="k-linha-nav__texto">
        <span className="k-linha-nav__titulo">{titulo}</span>
        {apoio ? <span className="k-linha-nav__apoio">{apoio}</span> : null}
      </span>
      <span className="k-linha-nav__seta" aria-hidden="true">
        <Icone nome="seta" tamanho={18} />
      </span>
    </a>
  )
}
