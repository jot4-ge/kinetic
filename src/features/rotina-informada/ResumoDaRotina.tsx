import type { RotinaDesejada } from "@/types"
import { resumirRotina } from "./rotina-informada-core"

export function ResumoDaRotina({ rotina }: { rotina: RotinaDesejada }) {
  return (
    <dl className="resumo-rotina">
      {resumirRotina(rotina).map(({ rotulo, valor }) => (
        <div key={rotulo} className="resumo-rotina__linha">
          <dt className="resumo-rotina__rotulo">{rotulo}</dt>
          <dd className="resumo-rotina__valor">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
