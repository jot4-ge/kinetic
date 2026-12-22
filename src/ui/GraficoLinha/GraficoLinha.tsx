import { useEffect, useId, useRef, useState } from "react"
import { cx } from "../cx"
import { caminhoArea, caminhoLinha, dominioY, escala, type Area, type PontoXY } from "./grafico-core"
import "./GraficoLinha.css"

export interface GraficoLinhaProps {
  /** Medidas pontuais (pontos pequenos). */
  pontos: readonly PontoXY[]
  /** A série principal (linha e área), ex.: a média móvel. O último ponto ganha destaque. */
  linha: readonly PontoXY[]
  dominioX: readonly [number, number]
  /** Linha tracejada de referência; omita quando não há meta. */
  meta?: { valor: number; rotulo: string }
  rotulosX: readonly { x: number; texto: string }[]
  formatarY?: (valor: number) => string
  /** Resumo em texto para leitor de tela (o desenho é uma imagem). */
  descricao: string
  altura?: number
  className?: string
}

const MARGEM = { esquerda: 30, direita: 14, topo: 12, base: 26 }
const LARGURA_INICIAL = 600

// Desenha no tamanho real do contêiner (não escala o viewBox), para que texto e
// pontos tenham o mesmo tamanho no celular e no PC.
function useLargura() {
  const ref = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(LARGURA_INICIAL)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === "undefined") return
    const medir = () => setLargura(Math.max(160, Math.round(el.getBoundingClientRect().width)))
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, largura }
}

export function GraficoLinha({
  pontos,
  linha,
  dominioX,
  meta,
  rotulosX,
  formatarY = (v) => String(v),
  descricao,
  altura = 220,
  className,
}: GraficoLinhaProps) {
  const { ref, largura } = useLargura()
  const gradiente = useId()
  const valores = [...pontos.map((p) => p.y), ...linha.map((p) => p.y), ...(meta ? [meta.valor] : [])]
  const dom = dominioY(valores)
  const area: Area = { largura, altura, ...MARGEM }
  const e = escala(dominioX, dom, area)
  const naTela = (p: PontoXY) => ({ x: e.x(p.x), y: e.y(p.y) })
  const linhaTela = linha.map(naTela)
  const baseY = altura - MARGEM.base
  const ultimo = linhaTela[linhaTela.length - 1]

  return (
    <div ref={ref} className={cx("k-grafico", className)}>
      <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={descricao}>
        <defs>
          <linearGradient id={gradiente} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {dom.marcas.map((v) => (
          <g key={v}>
            <line className="k-grafico__grade" x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={e.y(v)} y2={e.y(v)} />
            <text className="k-grafico__rotulo" x={MARGEM.esquerda - 6} y={e.y(v) + 4} textAnchor="end">
              {formatarY(v)}
            </text>
          </g>
        ))}
        {meta ? (
          <g>
            <line className="k-grafico__meta" x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={e.y(meta.valor)} y2={e.y(meta.valor)} />
            <text className="k-grafico__rotulo k-grafico__rotulo--meta" x={largura - MARGEM.direita} y={e.y(meta.valor) - 5} textAnchor="end">
              {meta.rotulo}
            </text>
          </g>
        ) : null}
        {linhaTela.length > 1 ? <path d={caminhoArea(linhaTela, baseY)} fill={`url(#${gradiente})`} /> : null}
        {pontos.map((p) => {
          const t = naTela(p)
          return <circle key={`${p.x}-${p.y}`} className="k-grafico__ponto" cx={t.x} cy={t.y} r={2} />
        })}
        {linhaTela.length > 1 ? <path className="k-grafico__linha" d={caminhoLinha(linhaTela)} /> : null}
        {ultimo ? <circle className="k-grafico__atual" cx={ultimo.x} cy={ultimo.y} r={5} /> : null}
        {rotulosX.map((r) => (
          <text key={r.x} className="k-grafico__rotulo" x={e.x(r.x)} y={altura - 6} textAnchor="middle">
            {r.texto}
          </text>
        ))}
      </svg>
    </div>
  )
}
