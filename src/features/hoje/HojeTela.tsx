// Tela Hoje na identidade v2 (fase 3 da remodelagem, ADR-0020/0022). Compõe só
// componentes de src/ui/; as derivações vêm de painel-core.ts (puras, testadas),
// a edição do Registro de useEdicaoRegistro + reducers de hoje-core. Nenhuma
// regra de negócio mora aqui.
//
// Ordem no celular: Hero, refeição atual (sobre o Hero), "Como está o dia",
// "Esta semana", "O dia" (refeições, treino) e Checklist. No PC (≥768px), duas
// colunas: refeição atual + "O dia" à esquerda; resumo + semana à direita; o
// Hero ganha três métricas. CSS em src/styles/hoje.css.
//
// Rolagem (só no celular): passado o Hero, ele fica compacto e preso no topo,
// e um resumo compacto aparece embaixo dele quando o resumo completo começa a
// passar por baixo do Hero. Sem animação além da do próprio Hero, que zera com
// prefers-reduced-motion (tokens).

import { useEffect, useRef, useState } from "react"
import { Arco, Cartao, Colunas, Copos, Frontao, Hero, Marcadores, Metrica, type DadoColuna } from "@/ui"
import { AvatarPerfil } from "@/features/shell/AvatarPerfil"
import { resolverPerfilDia } from "@/motor-geracao"
import { temExercicios } from "@/dominio/sessao"
import { diaDaSemanaDeISO } from "@/utils/data"
import type { AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, RegistroDeAderencia } from "@/types"
import { ordenarAtividades } from "@/features/semana/atividade-livre-core"
import { PainelAtividade, type AlvoPainelAtividade } from "@/features/semana/PainelAtividade"
import { useEdicaoRegistro } from "./useEdicaoRegistro"
import {
  consumoDoDia, contarCopos, estadoDoDia, formatarEyebrow, formatarSequencia, horaDe,
  kcalRestantes, proximaRefeicao, refeicaoAtual, refeicoesSeguidas, resumirSemana, resumirTreino,
  sequenciaDeDias, subtituloDoDia, tituloDoDia,
} from "./painel-core"
import {
  CartaoAtividadeLivre, CartaoRefeicaoAtual, CartaoSemSessao, CartaoTreino, ChecklistDoDia, ItemRefeicao,
  ResumoDoDia,
} from "./blocos-dia"

// ─── Rolagem ────────────────────────────────────────────────────────────────

const CELULAR = "(max-width: 767px)"

function pxDaVariavel(nome: string): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(nome)) || 0
}

// compacto: o Hero já rolou até sobrar só a altura compacta.
// resumoCompacto: o resumo completo começou a passar por baixo do Hero compacto.
function useRolagem(resumoRef: React.RefObject<HTMLElement | null>) {
  const [estado, setEstado] = useState({ compacto: false, resumoCompacto: false })

  useEffect(() => {
    const mq = window.matchMedia(CELULAR)
    let quadro = 0
    function medir() {
      quadro = 0
      if (!mq.matches) {
        setEstado((e) => (e.compacto || e.resumoCompacto ? { compacto: false, resumoCompacto: false } : e))
        return
      }
      const alturaHero = pxDaVariavel("--hero-altura")
      const alturaCompacta = pxDaVariavel("--hero-altura-compacta")
      const compacto = window.scrollY > alturaHero - alturaCompacta
      const topoResumo = resumoRef.current?.getBoundingClientRect().top ?? Infinity
      const resumoCompacto = compacto && topoResumo < alturaCompacta
      setEstado((e) =>
        e.compacto === compacto && e.resumoCompacto === resumoCompacto ? e : { compacto, resumoCompacto },
      )
    }
    function agendar() {
      if (!quadro) quadro = requestAnimationFrame(medir)
    }
    medir()
    window.addEventListener("scroll", agendar, { passive: true })
    mq.addEventListener("change", agendar)
    return () => {
      window.removeEventListener("scroll", agendar)
      mq.removeEventListener("change", agendar)
      if (quadro) cancelAnimationFrame(quadro)
    }
  }, [resumoRef])

  return estado
}

// ─── Tela ─────────────────────────────────────────────────────────────────────

export interface HojeTelaProps {
  data: ISODate
  plano: Plano
  registroExistente: RegistroDeAderencia | null
  /** Registros de outros dias, para a semana e a sequência. */
  registrosAnteriores: readonly RegistroDeAderencia[]
  planos: readonly Plano[]
  exercicios: ReadonlyMap<string, Exercicio>
  /** Atividades livres do dia (ADR-0023). */
  atividades: readonly AtividadeLivre[]
  onSalvarAtividade: (atividade: AtividadeLivre) => Promise<void>
  onRemoverAtividade: (id: AtividadeLivreId) => Promise<void>
  /** Nome do Usuario, para as iniciais do avatar. */
  nomeUsuario?: string | null
}

export function HojeTela({
  data, plano, registroExistente, registrosAnteriores, planos, exercicios, atividades, onSalvarAtividade,
  onRemoverAtividade, nomeUsuario,
}: HojeTelaProps) {
  const [alvoAtividade, setAlvoAtividade] = useState<AlvoPainelAtividade | null>(null)
  const { registro, erroSalvar, aplicar } = useEdicaoRegistro({
    data,
    plano,
    registroExistente,
    retroativo: false,
  })
  const resumoRef = useRef<HTMLElement>(null)
  const { compacto, resumoCompacto } = useRolagem(resumoRef)

  const dia = diaDaSemanaDeISO(data)
  const refeicoes = [...(resolverPerfilDia(plano.perfis_refeicao, dia)?.refeicoes ?? [])].sort((a, b) =>
    a.horario.localeCompare(b.horario),
  )
  const sessao = plano.sessoes_treino.find((s) => s.dia_da_semana === dia)
  const treino = sessao ? resumirTreino(sessao, exercicios) : null

  const hora = horaDe(new Date())
  const estado = estadoDoDia(refeicoes, registro, temExercicios(sessao))
  const atual = refeicaoAtual(refeicoes, registro, hora)
  const proxima = proximaRefeicao(refeicoes, registro, hora)

  const consumo = consumoDoDia(refeicoes, registro)
  const { restantes } = kcalRestantes(plano.meta_calorica_diaria, consumo.kcal)
  const aguaMl = registro.agua_consumida_ml ?? 0
  const copos = contarCopos(aguaMl, plano.meta_agua_diaria_ml)
  const seguidas = refeicoesSeguidas(refeicoes, registro)

  const todosRegistros = [...registrosAnteriores.filter((r) => r.data !== data), registro]
  const sequencia = sequenciaDeDias(data, todosRegistros, planos)
  const semana: DadoColuna[] = resumirSemana(data, todosRegistros, planos).map((d) => ({
    valor: d.valor,
    rotulo: String(Number(d.data.slice(8))),
    atual: d.hoje,
    selecionado: d.hoje,
  }))

  const eyebrow = formatarEyebrow(data)

  return (
    <div className={`hoje-tela${compacto ? " is-compacto" : ""}`}>
      <div className="hoje-tela__topo">
        <Hero
          estado={estado}
          compacto={compacto}
          eyebrow={eyebrow}
          titulo={tituloDoDia(estado, treino)}
          subtitulo={subtituloDoDia(treino, refeicoes.length)}
          acao={
            <AvatarPerfil nome={nomeUsuario} />
          }
        />
        {/* Duplica, em pequeno, o resumo completo (que continua na página): por
            isso fora da árvore de acessibilidade. */}
        <div className="hoje-tela__resumo-compacto" hidden={!resumoCompacto} aria-hidden="true">
          <Arco valor={consumo.kcal / plano.meta_calorica_diaria} numero={restantes} legenda="kcal" tamanho={64} />
          <span className="ui-meta hoje-tela__suave">Água</span>
          <Copos cheios={copos.cheios} total={copos.total} />
          <span className="ui-meta hoje-tela__suave">Refeições</span>
          <Marcadores feitos={seguidas} total={refeicoes.length} />
        </div>
        <div className="hoje-tela__metricas">
          <Metrica rotulo="Sequência" valor={sequencia} unidade={sequencia === 1 ? "dia" : "dias"} />
          <Metrica rotulo="Kcal restantes" valor={restantes} />
          <Metrica rotulo="Próximo" valor={proxima ? proxima.horario : "—"} nota={proxima?.nome} />
        </div>
      </div>

      {erroSalvar ? (
        <p className="hoje-tela__erro" role="alert">
          {erroSalvar}
        </p>
      ) : null}

      <div className={`hoje-tela__grade${atual ? "" : " hoje-tela__grade--sem-agora"}`}>
        {atual ? (
          <div className="hoje-tela__area-agora">
            <CartaoRefeicaoAtual refeicao={atual} hora={hora} registro={registro} aplicar={aplicar} />
          </div>
        ) : null}

        <section className="hoje-tela__area-resumo" ref={resumoRef} aria-labelledby="hoje-resumo-titulo">
          <Frontao nivel="secao" como="h2" className="hoje-tela__titulo-resumo">
            <span id="hoje-resumo-titulo">Como está o dia</span>
          </Frontao>
          <ResumoDoDia plano={plano} refeicoes={refeicoes} registro={registro} aplicar={aplicar} />
        </section>

        <Cartao como="section" className="hoje-tela__area-semana hoje-tela__semana">
          <div className="hoje-tela__linha">
            <Frontao nivel="secao" como="h2">
              Esta semana
            </Frontao>
            <span className="ui-dado hoje-tela__suave">{formatarSequencia(sequencia)}</span>
          </div>
          <Colunas dados={semana} meta={100} rotulo="Refeições seguidas por dia nesta semana" />
          <p className="ui-meta hoje-tela__suave hoje-tela__sem-margem">
            <span className="hoje-tela__legenda-meta" aria-hidden="true" /> meta 100% · % de refeições seguidas
          </p>
        </Cartao>

        <div className="hoje-tela__area-dia">
          <section aria-labelledby="hoje-dia-titulo">
            <Frontao nivel="secao" como="h2">
              <span id="hoje-dia-titulo">O dia</span>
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
                    atual={refeicao.id === atual?.id}
                    hora={hora}
                    aplicar={aplicar}
                  />
                ))}
              </ul>
            )}
            {treino ? (
              <CartaoTreino treino={treino} registro={registro} aplicar={aplicar} />
            ) : (
              <CartaoSemSessao />
            )}
            {ordenarAtividades(atividades).map((atividade) => (
              <CartaoAtividadeLivre
                key={atividade.id}
                atividade={atividade}
                onAbrir={() => setAlvoAtividade({ editar: atividade })}
              />
            ))}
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
