import { cx } from "../cx"
import { descricaoDoAnel, segmentosDoAnel, type EstadoAnel, type Traco } from "./anel-core"
import "./Anel.css"

export interface AnelProps {
  /** Omita (ou null) quando a meta não se aplica ao dia. */
  refeicoes?: EstadoAnel
  treino?: EstadoAnel
  agua?: EstadoAnel
  numero?: number
  hoje?: boolean
  selecionado?: boolean
  tamanho?: number
  className?: string
}

export function Anel({
  refeicoes,
  treino,
  agua,
  numero,
  hoje,
  selecionado,
  tamanho = 44,
  className,
}: AnelProps) {
  const centro = tamanho / 2
  const r = tamanho / 2 - 5
  const estados = { refeicoes, treino, agua }

  function desenhar(traco: Traco, cor: string, key: string) {
    const estilo = { fill: "none", stroke: cor, strokeWidth: 4.5, strokeLinecap: "round" as const }
    return traco.tipo === "circulo" ? (
      <circle key={key} cx={centro} cy={centro} r={r} {...estilo} />
    ) : (
      <path key={key} d={traco.d} {...estilo} />
    )
  }

  return (
    <svg
      className={cx("k-anel", className)}
      width={tamanho}
      height={tamanho}
      viewBox={`0 0 ${tamanho} ${tamanho}`}
      role="img"
      aria-label={descricaoDoAnel(estados, { numero, hoje, selecionado })}
    >
      {selecionado ? <circle cx={centro} cy={centro} r={centro - 1} fill="var(--ouro-tint)" /> : null}
      {hoje ? (
        <circle cx={centro} cy={centro} r={centro - 0.8} fill="none" stroke="var(--accent)" strokeWidth={1.5} />
      ) : null}
      {segmentosDoAnel(estados, centro, r).map((s) => [
        desenhar(s.trilha, "var(--border-hairline)", `${s.pilar}-trilha`),
        s.preenchimento ? desenhar(s.preenchimento, s.cor, `${s.pilar}-cheio`) : null,
      ])}
      {numero != null ? (
        <text x={centro} y={centro + 4} textAnchor="middle" className="k-anel__num">
          {numero}
        </text>
      ) : null}
    </svg>
  )
}
