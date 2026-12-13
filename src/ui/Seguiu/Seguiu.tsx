import { useState } from "react"
import { cx } from "../cx"
import "./Seguiu.css"

export type ValorSeguiu = "seguiu" | "nao" | null

export interface SeguiuProps {
  /** Informado, o componente é controlado; omitido, guarda o próprio estado. */
  valor?: ValorSeguiu
  onChange?: (valor: ValorSeguiu) => void
  /** Nomeia o item registrado. */
  rotulo?: string
  className?: string
}

const OPCOES = [
  { id: "seguiu", texto: "Seguiu" },
  { id: "nao", texto: "Não seguiu" },
] as const

export function Seguiu({ valor, onChange, rotulo = "Seguiu o plano", className }: SeguiuProps) {
  const [interno, setInterno] = useState<ValorSeguiu>(null)
  const atual = valor !== undefined ? valor : interno

  function escolher(opcao: ValorSeguiu) {
    // Tocar na posição ativa limpa.
    const novo = atual === opcao ? null : opcao
    setInterno(novo)
    onChange?.(novo)
  }

  return (
    <div className={cx("k-seguiu", className)} role="group" aria-label={rotulo}>
      {OPCOES.map(({ id, texto }) => (
        <button
          key={id}
          type="button"
          className={cx("k-seguiu__btn", `k-seguiu__btn--${id}`, atual === id && "is-ativo")}
          aria-pressed={atual === id}
          onClick={() => escolher(id)}
        >
          {texto}
        </button>
      ))}
    </div>
  )
}
