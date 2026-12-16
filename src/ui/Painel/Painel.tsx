import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react"
import { cx } from "../cx"
import { Botao } from "../Botao/Botao"
import "./Painel.css"

export interface PainelProps {
  /** Controlado: quem abre e fecha é o dono do estado. */
  aberto: boolean
  /** Botão fechar, Esc e toque fora do painel. */
  onFechar: () => void
  titulo: string
  children: ReactNode
  className?: string
}

// Painel sobre a tela: bottom sheet no celular, diálogo centralizado no PC.
// <dialog> nativo com showModal(): o navegador prende o foco no painel, deixa o
// resto da página inerte, fecha com Esc (evento cancel) e devolve o foco a quem
// o abriu. Nenhuma dependência. O que o <dialog> não faz: o Tab, depois do
// último controle, sai para a barra do navegador; aqui ele volta ao primeiro.
const FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

function prenderTab(e: KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== "Tab") return
  // Rádios de um mesmo grupo são uma parada só do Tab: conta-se o marcado (ou
  // o primeiro do grupo, se nenhum estiver marcado).
  const todos = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== "radio") return true
    const grupo = [...e.currentTarget.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(el.name)}"]`)]
    return el === (grupo.find((r) => r.checked) ?? grupo[0])
  })
  if (todos.length === 0) return
  const primeiro = todos[0]
  const ultimo = todos[todos.length - 1]
  const ativo = document.activeElement
  if (!e.shiftKey && ativo === ultimo) {
    e.preventDefault()
    primeiro.focus()
  } else if (e.shiftKey && ativo === primeiro) {
    e.preventDefault()
    ultimo.focus()
  }
}

export function Painel({ aberto, onFechar, titulo, children, className }: PainelProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (aberto && !dialogo.open) dialogo.showModal()
    if (!aberto && dialogo.open) dialogo.close()
  }, [aberto])

  return (
    <dialog
      ref={ref}
      className={cx("k-painel", className)}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        // Esc: quem fecha é o dono do estado, para `aberto` não ficar defasado.
        e.preventDefault()
        onFechar()
      }}
      onKeyDown={prenderTab}
      onClick={(e) => {
        // O conteúdo ocupa o diálogo inteiro; o alvo só é o próprio <dialog>
        // quando o toque cai no fundo (::backdrop).
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      <div className="k-painel__conteudo">
        <span className="k-painel__alca" aria-hidden="true" />
        <div className="k-painel__topo">
          <h2 id={idTitulo} className="ui-titulo-secao k-painel__titulo">
            {titulo}
          </h2>
          <Botao variante="fantasma" icone="fechar" rotulo="Fechar" onClick={onFechar} />
        </div>
        {aberto ? children : null}
      </div>
    </dialog>
  )
}
