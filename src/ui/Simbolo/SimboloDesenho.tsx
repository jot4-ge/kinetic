// Desenho do símbolo A3 (viewBox 64×64): três colunas, a central mais alta,
// sobre estilóbata. Usado por Simbolo e pela arte do Hero. As cores vêm de
// --k-sim e --k-sim-fundo, definidas por quem o contém.

const COLUNAS = [
  { x: 7, altura: 24 },
  { x: 26, altura: 36 },
  { x: 45, altura: 48 },
]

export function SimboloDesenho() {
  return (
    <>
      {COLUNAS.map(({ x, altura }) => {
        const y = 56 - altura
        return (
          <g key={x}>
            <rect x={x} y={y} width="12" height={altura - 3} fill="var(--k-sim)" />
            <path
              d={`M${x + 4} ${y + 6}V50M${x + 8} ${y + 6}V50`}
              stroke="var(--k-sim-fundo)"
              strokeWidth="1"
              opacity=".7"
            />
            <rect x={x - 2} y={y - 3} width="16" height="3" fill="var(--k-sim)" />
            <polygon
              points={`${x - 1},${y} ${x + 13},${y} ${x + 11},${y + 3} ${x + 1},${y + 3}`}
              fill="var(--k-sim)"
            />
            <rect x={x - 2} y="53" width="16" height="3" fill="var(--k-sim)" />
          </g>
        )
      })}
      <rect x="3" y="57" width="58" height="2" fill="var(--k-sim)" />
      <rect x="0" y="60.5" width="64" height="1.5" fill="var(--k-sim)" opacity=".5" />
    </>
  )
}
