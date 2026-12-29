// Pergunta ao salvar a rotina (ADR-0032). A rotina desejada já está gravada: aqui
// só se decide se o Plano acompanha. Fechar vale como "Manter o atual".
//
// Com o treino fora do período acordado, o Motor não gera: o mesmo painel diz o que
// ajustar, em vez da pergunta.

import { Botao, Painel } from "@/ui"
import type { DiaDaSemana } from "@/types"
import type { ProblemaDoPeriodo } from "./rotina-informada-core"

export interface PainelOfertaProps {
  aberto: boolean
  /** O que mudou, em linguagem simples (textoDaDiferenca). */
  texto: string
  /** Presente = não dá para gerar ainda. */
  problema: ProblemaDoPeriodo | null
  onFechar: () => void
  onGerar: () => void
  onAjustarTreino: (dia: DiaDaSemana) => void
}

export function PainelOferta({ aberto, texto, problema, onFechar, onGerar, onAjustarTreino }: PainelOfertaProps) {
  const dia = problema?.dia
  return (
    <Painel aberto={aberto} onFechar={onFechar} titulo={problema ? "Ajuste o horário" : "Gerar um plano novo?"}>
      {problema ? (
        <div className="painel-oferta" key="problema">
          <p className="ui-corpo-ui painel-oferta__texto" role="alert">
            {problema.texto}
          </p>
          {dia ? (
            <Botao grande autoFocus onClick={() => onAjustarTreino(dia)}>
              Ajustar horário do treino
            </Botao>
          ) : null}
          <Botao variante="secundario" grande onClick={onFechar}>
            Agora não
          </Botao>
        </div>
      ) : (
        <div className="painel-oferta" key="pergunta">
          <p className="ui-corpo-ui painel-oferta__texto">{texto}</p>
          <p className="painel-atividade__texto painel-oferta__texto">
            Sua mudança já está salva. Gerar um plano novo arquiva o atual, que continua no histórico.
          </p>
          <Botao grande onClick={onGerar}>
            Gerar plano novo
          </Botao>
          <Botao variante="secundario" grande onClick={onFechar}>
            Manter o atual
          </Botao>
        </div>
      )}
    </Painel>
  )
}
