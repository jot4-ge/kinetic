import type { FormEvent, ReactNode, Ref } from "react"
import { cx } from "../cx"
import { BarraProgresso } from "../BarraProgresso/BarraProgresso"
import { Botao } from "../Botao/Botao"
import { Simbolo } from "../Simbolo/Simbolo"
import "./Passo.css"

export interface PassoProps {
  numero: number
  total: number
  titulo: string
  /** Uma linha, só quando a resposta tem consequência. */
  apoio?: string
  /** O símbolo entre filetes, acima do título. */
  ornamento?: boolean
  /** Ausente = sem o botão Voltar (o primeiro passo). */
  onVoltar?: () => void
  onContinuar: () => void
  rotuloContinuar?: string
  ocupado?: boolean
  /** O que impediu de continuar, quando não é de um campo. */
  erro?: string | null
  /** Para mover o foco ao título na troca de passo. */
  refTitulo?: Ref<HTMLHeadingElement>
  /** Fora do formulário, depois dos botões. */
  depois?: ReactNode
  children: ReactNode
}

// Moldura de um passo de um fluxo: símbolo e progresso, título, conteúdo e os botões.
// Enter em um campo continua, como em qualquer formulário.
export function Passo({
  numero, total, titulo, apoio, ornamento, onVoltar, onContinuar, rotuloContinuar = "Continuar", ocupado, erro,
  refTitulo, depois, children,
}: PassoProps) {
  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!ocupado) onContinuar()
  }
  return (
    <main className="k-passo">
      <div className="k-passo__progresso">
        <Simbolo tamanho={32} rotulo="Kinetic" />
        <BarraProgresso valor={numero} max={total} rotulo="Progresso" texto={`Passo ${numero} de ${total}`} />
      </div>
      {ornamento ? (
        <div className="k-passo__ornamento" aria-hidden="true">
          <span className="k-passo__filete" />
          <Simbolo tamanho={64} />
          <span className="k-passo__filete" />
        </div>
      ) : null}
      <header className="k-passo__cabecalho">
        <h1 ref={refTitulo} tabIndex={-1} className="ui-titulo-tela k-passo__titulo">
          {titulo}
        </h1>
        {apoio ? <p className="k-passo__apoio">{apoio}</p> : null}
      </header>
      <form className="k-passo__form" onSubmit={enviar} noValidate>
        <div className="k-passo__conteudo">{children}</div>
        {erro ? (
          <p className="k-passo__erro" role="alert">
            {erro}
          </p>
        ) : null}
        <div className={cx("k-passo__acoes", !!onVoltar && "k-passo__acoes--com-voltar")}>
          {onVoltar ? (
            <Botao variante="secundario" grande onClick={onVoltar} disabled={ocupado}>
              Voltar
            </Botao>
          ) : null}
          <Botao type="submit" grande disabled={ocupado}>
            {rotuloContinuar}
          </Botao>
        </div>
      </form>
      {depois}
    </main>
  )
}
