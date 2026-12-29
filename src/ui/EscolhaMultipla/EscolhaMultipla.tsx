import { useId, type CSSProperties } from "react"
import { cx } from "../cx"
import "../Escolha/Escolha.css"

export interface OpcaoEscolhaMultipla<T extends string> {
  valor: T
  rotulo: string
  /** Nome completo para leitor de tela, quando o rótulo é uma abreviação. */
  nome?: string
}

export interface EscolhaMultiplaProps<T extends string> {
  /** Nome do grupo para leitor de tela (a legenda fica oculta). */
  rotulo: string
  opcoes: readonly OpcaoEscolhaMultipla<T>[]
  valores: readonly T[]
  onChange: (valores: readonly T[]) => void
  erro?: string
  /** Chips por linha; o padrão é 3. */
  colunas?: number
  className?: string
}

// Os chips da Escolha, com mais de uma opção marcada. Caixas de seleção nativas:
// Tab passa por cada uma, e o leitor de tela diz se está marcada.
export function EscolhaMultipla<T extends string>({
  rotulo,
  opcoes,
  valores,
  onChange,
  erro,
  colunas = 3,
  className,
}: EscolhaMultiplaProps<T>) {
  const nome = useId()
  const idErro = `${nome}-erro`
  return (
    <fieldset
      className={cx("k-escolha", !!erro && "k-escolha--erro", className)}
      aria-describedby={erro ? idErro : undefined}
    >
      <legend className="visualmente-oculto">{rotulo}</legend>
      <div className="k-escolha__opcoes" style={{ "--k-escolha-colunas": colunas } as CSSProperties}>
        {opcoes.map((opcao) => {
          const ativo = valores.includes(opcao.valor)
          return (
            <label key={opcao.valor} className={cx("k-escolha__opcao", ativo && "is-ativo")}>
              <input
                type="checkbox"
                className="k-escolha__radio"
                name={nome}
                value={opcao.valor}
                checked={ativo}
                aria-label={opcao.nome}
                // Na ordem das opções, não na do toque.
                onChange={() =>
                  onChange(opcoes.map((o) => o.valor).filter((v) => (v === opcao.valor ? !ativo : valores.includes(v))))
                }
              />
              <span>{opcao.rotulo}</span>
            </label>
          )
        })}
      </div>
      {erro ? (
        <span id={idErro} className="k-escolha__erro">
          {erro}
        </span>
      ) : null}
    </fieldset>
  )
}
