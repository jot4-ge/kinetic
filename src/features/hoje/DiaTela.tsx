// Tela de um dia passado (/dia/:data) na identidade v2 (fase 4 da remodelagem).
// Substitui o editor antigo (RegistroDoDia). Compõe os MESMOS blocos da Hoje
// (blocos-dia.tsx) e grava pelo mesmo hook, com `retroativo` ligado: toda
// escrita carimba editado_em, inclusive a primeira (ADR-0008/0015). O status de
// refeição continua binário (ADR-0001).
//
// O que a Hoje tem e um dia passado não: refeição de "agora", métrica
// "Próximo", sequência e "Esta semana" — tudo isso depende do relógio. O Hero
// traz "Voltar" (para a Semana) no lugar do Perfil. CSS: hoje.css (classes
// hoje-tela__*) e o pouco que é só daqui em semana.css (.dia-tela).

import { useState } from "react"
import { Link } from "react-router-dom"
import { Frontao, Hero, Icone } from "@/ui"
import { resolverPerfilDia } from "@/motor-geracao"
import { temExercicios } from "@/dominio/sessao"
import { diaDaSemanaDeISO } from "@/utils/data"
import type { AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, RegistroDeAderencia } from "@/types"
import { PainelAtividade, type AlvoPainelAtividade } from "@/features/semana/PainelAtividade"
import { useVoltar } from "@/features/shell/useVoltar"
import { useEdicaoRegistro } from "./useEdicaoRegistro"
import { atividadesDoDia } from "./atividades-do-dia-core"
import { estadoDoDia, formatarEyebrow, resumirTreino, subtituloDoDia, tituloDoDia } from "./painel-core"
import {
  CartaoAtividadeLivre, CartaoJjAnterior, CartaoSemSessao, CartaoTreino, ChecklistDoDia, ItemRefeicao, ResumoDoDia,
} from "./blocos-dia"

export interface DiaTelaProps {
  data: ISODate
  plano: Plano
  registroExistente: RegistroDeAderencia | null
  exercicios: ReadonlyMap<string, Exercicio>
  atividades: readonly AtividadeLivre[]
  onSalvarAtividade: (atividade: AtividadeLivre) => Promise<void>
  onRemoverAtividade: (id: AtividadeLivreId) => Promise<void>
}

export function DiaTela({
  data, plano, registroExistente, exercicios, atividades, onSalvarAtividade, onRemoverAtividade,
}: DiaTelaProps) {
  const [alvoAtividade, setAlvoAtividade] = useState<AlvoPainelAtividade | null>(null)
  const voltar = useVoltar()
  const { registro, erroSalvar, aplicar } = useEdicaoRegistro({ data, plano, registroExistente, retroativo: true })

  const dia = diaDaSemanaDeISO(data)
  const refeicoes = [...(resolverPerfilDia(plano.perfis_refeicao, dia)?.refeicoes ?? [])].sort((a, b) =>
    a.horario.localeCompare(b.horario),
  )
  const sessao = plano.sessoes_treino.find((s) => s.dia_da_semana === dia)
  const treino = sessao ? resumirTreino(sessao, exercicios) : null
  const estado = estadoDoDia(refeicoes, registro, temExercicios(sessao))

  return (
    <div className="hoje-tela dia-tela">
      <div className="dia-tela__topo">
        <Hero
          estado={estado}
          eyebrow={formatarEyebrow(data)}
          titulo={tituloDoDia(estado, treino)}
          subtitulo={subtituloDoDia(treino, refeicoes.length)}
          acao={
            <Link to={voltar.para} state={voltar.state} className="hoje-tela__avatar" aria-label={voltar.rotulo}>
              <Icone nome="voltar" tamanho={22} />
            </Link>
          }
        />
      </div>

      {erroSalvar ? (
        <p className="hoje-tela__erro" role="alert">
          {erroSalvar}
        </p>
      ) : null}

      <div className="hoje-tela__grade hoje-tela__grade--sem-agora">
        <section className="hoje-tela__area-resumo" aria-labelledby="dia-resumo-titulo">
          <Frontao nivel="secao" como="h2" className="hoje-tela__titulo-resumo">
            <span id="dia-resumo-titulo">Como foi o dia</span>
          </Frontao>
          <ResumoDoDia plano={plano} refeicoes={refeicoes} registro={registro} aplicar={aplicar} />
        </section>

        <div className="hoje-tela__area-dia">
          <section aria-labelledby="dia-dia-titulo">
            <Frontao nivel="secao" como="h2">
              <span id="dia-dia-titulo">O dia</span>
            </Frontao>
            {refeicoes.length === 0 ? (
              <p className="ui-corpo-ui hoje-tela__suave">Sem refeições definidas para este dia.</p>
            ) : (
              <ul className="hoje-tela__lista">
                {refeicoes.map((refeicao) => (
                  <ItemRefeicao
                    key={refeicao.id}
                    refeicao={refeicao}
                    registro={registro}
                    atual={false}
                    hora=""
                    aplicar={aplicar}
                  />
                ))}
              </ul>
            )}
            {treino ? (
              <CartaoTreino treino={treino} registro={registro} aplicar={aplicar} />
            ) : (
              <CartaoSemSessao ehHoje={false} />
            )}
            {atividadesDoDia(data, atividades, registroExistente).map((item) =>
              item.tipo === "livre" ? (
                <CartaoAtividadeLivre
                  key={item.atividade.id}
                  atividade={item.atividade}
                  onAbrir={() => setAlvoAtividade({ editar: item.atividade })}
                />
              ) : (
                <CartaoJjAnterior key="jj-anterior" />
              ),
            )}
            <button type="button" className="semana-tela__adicionar" onClick={() => setAlvoAtividade({ nova: data })}>
              <Icone nome="adicionar" tamanho={16} /> Adicionar atividade
            </button>
          </section>

          <ChecklistDoDia plano={plano} registro={registro} aplicar={aplicar} />
        </div>
      </div>

      <PainelAtividade
        alvo={alvoAtividade}
        onFechar={() => setAlvoAtividade(null)}
        onSalvar={onSalvarAtividade}
        onRemover={onRemoverAtividade}
      />
    </div>
  )
}
