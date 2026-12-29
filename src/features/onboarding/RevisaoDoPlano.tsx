// A revisão do onboarding (ADR-0033): os avisos primeiro, depois a meta e o resumo do
// que foi respondido. O Plano já foi gerado em memória; nada foi gravado.

import { Botao, Cartao, Metrica } from "@/ui"
import type { AvisoDaGeracao } from "@/motor-geracao"
import type { PlanoAtivo } from "@/types"
import { OBJETIVO_LABEL } from "@/features/perfil/perfil-core"
import { PASSOS, type IdPasso, type Rascunho } from "./fluxo-core"

export interface RevisaoDoPlanoProps {
  rascunho: Rascunho
  plano: PlanoAtivo
  avisos: readonly AvisoDaGeracao[]
  onEditar: (passo: IdPasso) => void
}

export function RevisaoDoPlano({ rascunho, plano, avisos, onEditar }: RevisaoDoPlanoProps) {
  return (
    <>
      {avisos.length > 0 ? (
        <Cartao titulo="Avisos">
          {avisos.map((aviso) => (
            <p key={aviso.texto} className="ui-corpo-ui onboarding__aviso">
              {aviso.texto}
            </p>
          ))}
        </Cartao>
      ) : null}
      <Cartao titulo={`Meta diária · ${OBJETIVO_LABEL[plano.objetivo]}`}>
        <div className="onboarding__metas">
          <Metrica rotulo="Calorias" valor={plano.meta_calorica_diaria.toLocaleString("pt-BR")} unidade="kcal" destaque />
          <Metrica rotulo="Proteína" valor={plano.meta_proteina_diaria_g} unidade="g" />
          <Metrica rotulo="Carboidrato" valor={plano.meta_carboidrato_diaria_g} unidade="g" />
          <Metrica rotulo="Gordura" valor={plano.meta_gordura_diaria_g} unidade="g" />
        </div>
      </Cartao>
      <Cartao titulo="Suas respostas">
        {PASSOS.filter((p) => p.resumir && !p.pular?.(rascunho)).map(({ id, titulo, resumir }) => (
          <section key={id} className="onboarding__resposta" aria-labelledby={`resposta-${id}`}>
            <div className="onboarding__resposta-topo">
              <h3 id={`resposta-${id}`} className="onboarding__quando">
                {titulo}
              </h3>
              <Botao variante="fantasma" aria-label={`Editar ${titulo}`} onClick={() => onEditar(id)}>
                Editar
              </Botao>
            </div>
            <dl className="resumo-rotina">
              {resumir!(rascunho).map(({ rotulo, valor }) => (
                <div key={rotulo} className="resumo-rotina__linha">
                  <dt className="resumo-rotina__rotulo">{rotulo}</dt>
                  <dd className="resumo-rotina__valor">{valor}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </Cartao>
    </>
  )
}
