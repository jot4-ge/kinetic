import { cx } from "../cx"
import { alturaDaColuna, descricaoDasColunas, posicaoDaMeta, type DadoColuna } from "./colunas-core"
import "./Colunas.css"

export interface ColunasProps {
  dados: DadoColuna[]
  meta?: number
  rotulo?: string
  className?: string
}

export function Colunas({ dados, meta = 90, rotulo = "Aderência por semana", className }: ColunasProps) {
  return (
    <div className={cx("k-colunas", className)} role="img" aria-label={descricaoDasColunas(rotulo, dados, meta)}>
      <div className="k-colunas__meta" style={{ bottom: posicaoDaMeta(meta) }}>
        <span>meta {meta}%</span>
      </div>
      <div className="k-colunas__grade">
        {dados.map((d, i) => {
          const altura = alturaDaColuna(d.valor)
          if (d.valor === null) {
            // Sem dado: só a base, para a semana manter o ritmo das colunas.
            return (
              <div key={i} className={cx("k-coluna", "is-vazia", d.atual && "is-atual", d.selecionado && "is-sel")}>
                <span className="k-coluna__valor">·</span>
                <svg width={18} height={4} viewBox="0 0 18 4" aria-hidden="true">
                  <rect x="0" y="1" width="18" height="3" opacity=".6" />
                </svg>
                <span className="k-coluna__rotulo">{d.rotulo}</span>
              </div>
            )
          }
          return (
            <div
              key={i}
              className={cx(
                "k-coluna",
                d.valor >= meta && "is-ok",
                d.atual && "is-atual",
                d.selecionado && "is-sel",
              )}
            >
              <span className="k-coluna__valor">{d.valor}</span>
              <svg width={18} height={altura + 8} viewBox={`0 0 18 ${altura + 8}`} aria-hidden="true">
                <rect x="0" y="0" width="18" height="3" />
                <polygon points="1,3 17,3 15,6 3,6" />
                <rect x="3" y="6" width="12" height={Math.max(altura - 8, 1)} />
                <rect x="1" y={altura - 2} width="16" height="3" />
                <rect x="0" y={altura + 1} width="18" height="3" opacity=".6" />
              </svg>
              <span className="k-coluna__rotulo">{d.rotulo}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
