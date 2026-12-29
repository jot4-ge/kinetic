import { useId, type CSSProperties } from "react"
import { cx } from "../cx"
import "./Escolha.css"

export interface OpcaoEscolha<T extends string> {
  valor: T
  rotulo: string
  /** Uma linha de explicação, abaixo do rótulo. */
  apoio?: string
}

export interface EscolhaProps<T extends string> {
  /** Nome do grupo para leitor de tela (a legenda fica oculta). */
  rotulo: string
  opcoes: readonly OpcaoEscolha<T>[]
  valor: T | null
  onChange?: (valor: T) => void
  erro?: string
  /** Chips por linha; o padrão é 3. */
  colunas?: number
  /** "chips" (padrão) ou "segmentada": faixa única, como o seletor de período
   *  do Progresso (fase 5). Mesmos rádios nativos nas duas. */
  variante?: "chips" | "segmentada"
  className?: string
}

// Chips de seleção única. Rádios nativos: setas trocam a opção, Tab entra e sai
// do grupo, e o leitor de tela anuncia "1 de 6, selecionado".
export function Escolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  onChange,
  erro,
  colunas = 3,
  variante = "chips",
  className,
}: EscolhaProps<T>) {
  const nome = useId()
  const idErro = `${nome}-erro`
  return (
    <fieldset
      className={cx("k-escolha", variante === "segmentada" && "k-escolha--segmentada", !!erro && "k-escolha--erro", className)}
      aria-describedby={erro ? idErro : undefined}
    >
      <legend className="visualmente-oculto">{rotulo}</legend>
      <div className="k-escolha__opcoes" style={{ "--k-escolha-colunas": colunas } as CSSProperties}>
        {opcoes.map((opcao) => {
          const ativo = opcao.valor === valor
          return (
            <label key={opcao.valor} className={cx("k-escolha__opcao", !!opcao.apoio && "k-escolha__opcao--com-apoio", ativo && "is-ativo")}>
              <input
                type="radio"
                className="k-escolha__radio"
                name={nome}
                value={opcao.valor}
                checked={ativo}
                onChange={() => onChange?.(opcao.valor)}
              />
              <span>{opcao.rotulo}</span>
              {opcao.apoio ? <span className="k-escolha__apoio">{opcao.apoio}</span> : null}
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
