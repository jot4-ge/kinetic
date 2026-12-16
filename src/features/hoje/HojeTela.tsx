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

import { useEffect, useId, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Arco, BarraProgresso, Botao, Cartao, Colunas, Copos, Etiqueta, Frontao, Hero,
  Icone, Marcadores, Metrica, Seguiu, type DadoColuna, type ValorSeguiu,
} from "@/ui"
import { resolverPerfilDia } from "@/motor-geracao"
import { diaDaSemanaDeISO } from "@/utils/data"
import type {
  AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, Refeicao, RegistroDeAderencia, StatusDeRefeicao,
} from "@/types"
import { ordenarAtividades, rotuloDaAtividade } from "@/features/semana/atividade-livre-core"
import { PainelAtividade, type AlvoPainelAtividade } from "@/features/semana/PainelAtividade"
import { useEdicaoRegistro } from "./useEdicaoRegistro"
import {
  alternarStatusRefeicao, definirChecklistItem, definirJJ, definirTreino, incrementarAgua,
  statusDaRefeicao,
} from "./hoje-core"
import {
  ML_POR_COPO, TITULO_DO_ESTADO, consumoDoDia, contarCopos, estadoDoDia, formatarEyebrow,
  formatarLitros, formatarSequencia, horaDe, kcalRestantes, proximaRefeicao, refeicaoAtual,
  refeicoesSeguidas, resumirSemana, resumirTreino, sequenciaDeDias, subtituloDoDia,
  type ResumoTreino,
} from "./painel-core"

const EXERCICIOS_VISIVEIS = 3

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

// ─── Peças ──────────────────────────────────────────────────────────────────

const VALOR_SEGUIU: Record<StatusDeRefeicao, ValorSeguiu> = { Seguiu: "seguiu", NaoSeguiu: "nao" }

function macrosCurtos(refeicao: Refeicao): string | null {
  const m = refeicao.opcoes[0]?.macros
  return m ? `${m.proteina_g}P ${m.carboidrato_g}C ${m.gordura_g}G` : null
}

// Seguiu/Não seguiu de uma refeição: o componente devolve null ao tocar na
// posição ativa, que o reducer trata como "desmarcar" (mesmo status de novo).
function SeguiuRefeicao({
  refeicao,
  registro,
  aplicar,
}: {
  refeicao: Refeicao
  registro: RegistroDeAderencia
  aplicar: (reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) => void
}) {
  const status = statusDaRefeicao(registro, refeicao.id)
  const opcao = refeicao.opcoes[0]
  if (!opcao) return null
  return (
    <Seguiu
      rotulo={refeicao.nome}
      valor={status ? VALOR_SEGUIU[status] : null}
      onChange={(valor) => {
        const alvo: StatusDeRefeicao | null =
          valor === "seguiu" ? "Seguiu" : valor === "nao" ? "NaoSeguiu" : status
        if (alvo) aplicar((r) => alternarStatusRefeicao(r, refeicao.id, alvo, opcao.id))
      }}
    />
  )
}

// Refeição atual cujo horário ainda não chegou é a próxima, não a de agora.
const etiquetaDaAtual = (refeicao: Refeicao, hora: string) => (refeicao.horario <= hora ? "Agora" : "A seguir")

function CartaoRefeicaoAtual({
  refeicao,
  hora,
  registro,
  aplicar,
}: {
  refeicao: Refeicao
  hora: string
  registro: RegistroDeAderencia
  aplicar: (reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) => void
}) {
  const opcao = refeicao.opcoes[0]
  const macros = macrosCurtos(refeicao)
  const etiqueta = etiquetaDaAtual(refeicao, hora)
  return (
    <Cartao variante="destaque" sobreposto className="hoje-tela__agora" como="section">
      <div className="hoje-tela__linha">
        <Etiqueta>{etiqueta}</Etiqueta>
        <span className="ui-dado hoje-tela__suave">
          {refeicao.horario}
          {opcao ? ` · ${opcao.macros.kcal} kcal` : ""}
        </span>
      </div>
      <h2 className="hoje-tela__agora-nome">{refeicao.nome}</h2>
      {opcao ? <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">{opcao.descricao}</p> : null}
      {macros ? <span className="ui-dado hoje-tela__suave">{macros}</span> : null}
      <SeguiuRefeicao refeicao={refeicao} registro={registro} aplicar={aplicar} />
    </Cartao>
  )
}

function ItemRefeicao({
  refeicao,
  registro,
  atual,
  hora,
  aplicar,
}: {
  refeicao: Refeicao
  registro: RegistroDeAderencia
  atual: boolean
  hora: string
  aplicar: (reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) => void
}) {
  const [aberto, setAberto] = useState(false)
  const idPainel = useId()
  const status = statusDaRefeicao(registro, refeicao.id)
  const opcao = refeicao.opcoes[0]
  const macros = macrosCurtos(refeicao)

  return (
    <li className={`hoje-tela__refeicao${atual ? " is-atual" : ""}`}>
      <button
        type="button"
        className="hoje-tela__refeicao-botao"
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={() => setAberto((a) => !a)}
      >
        <span className={`hoje-tela__marca${status === "Seguiu" ? " is-feita" : ""}`} aria-hidden="true">
          {status === "Seguiu" ? <Icone nome="check" tamanho={14} /> : null}
        </span>
        <span className="hoje-tela__refeicao-texto">
          <span className="hoje-tela__refeicao-nome">
            {refeicao.nome}
            {status === "Seguiu" ? <span className="visualmente-oculto"> — seguiu</span> : null}
            {status === "NaoSeguiu" ? <Etiqueta tom="neutra">Não seguiu</Etiqueta> : null}
            {atual && status === null ? <Etiqueta>{etiquetaDaAtual(refeicao, hora)}</Etiqueta> : null}
          </span>
          {macros ? <span className="ui-dado hoje-tela__suave">{macros}</span> : null}
        </span>
        <span className="hoje-tela__refeicao-numeros">
          {opcao ? <span className="ui-dado">{opcao.macros.kcal} kcal</span> : null}
          <span className="ui-dado hoje-tela__suave">{refeicao.horario}</span>
        </span>
      </button>
      <div id={idPainel} className="hoje-tela__refeicao-painel" hidden={!aberto}>
        {opcao ? <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">{opcao.descricao}</p> : null}
        <SeguiuRefeicao refeicao={refeicao} registro={registro} aplicar={aplicar} />
      </div>
    </li>
  )
}

function BotaoAlternar({
  feito,
  rotulo,
  onAlternar,
}: {
  feito: boolean
  rotulo: string
  onAlternar: () => void
}) {
  return (
    <Botao variante="secundario" icone={feito ? "check" : undefined} aria-pressed={feito} onClick={onAlternar}>
      {`${rotulo} concluído`}
    </Botao>
  )
}

function CartaoTreino({
  treino,
  registro,
  aplicar,
}: {
  treino: ResumoTreino
  registro: RegistroDeAderencia
  aplicar: (reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) => void
}) {
  const [todos, setTodos] = useState(false)
  const idLista = useId()
  const escondidos = treino.exercicios.length - EXERCICIOS_VISIVEIS
  const visiveis = todos ? treino.exercicios : treino.exercicios.slice(0, EXERCICIOS_VISIVEIS)
  return (
    <Cartao variante="treino" como="article" className="hoje-tela__treino">
      <Etiqueta tom="azul">Treino</Etiqueta>
      <div>
        <h3 className="hoje-tela__treino-nome">{treino.grupos || "Treino do dia"}</h3>
        <span className="ui-dado hoje-tela__suave">
          {treino.totalSeries} séries · {treino.exercicios.length} exercícios
        </span>
      </div>
      <ul id={idLista} className="hoje-tela__exercicios">
        {visiveis.map((ex) => (
          <li key={ex.id}>
            <span>{ex.nome}</span>
            <span className="ui-dado hoje-tela__suave hoje-tela__prescricao">{ex.prescricao}</span>
          </li>
        ))}
      </ul>
      {escondidos > 0 ? (
        <Botao variante="fantasma" aria-expanded={todos} aria-controls={idLista} onClick={() => setTodos((t) => !t)}>
          {todos ? "Mostrar menos" : `+ ${escondidos} ${escondidos === 1 ? "exercício" : "exercícios"}`}
        </Botao>
      ) : null}
      <div className="hoje-tela__alternar">
        <BotaoAlternar
          feito={registro.treino_realizado === true}
          rotulo="Treino"
          onAlternar={() => aplicar((r) => definirTreino(r, r.treino_realizado !== true))}
        />
        <BotaoAlternar
          feito={registro.jj_realizado === true}
          rotulo="Jiu-jitsu"
          onAlternar={() => aplicar((r) => definirJJ(r, r.jj_realizado !== true))}
        />
      </div>
    </Cartao>
  )
}

// Atividade livre do dia (ADR-0023): só mostra; tocar abre o painel, onde se
// edita ou remove. Não é Aderência, então não tem botão de concluído.
function CartaoAtividadeLivre({ atividade, onAbrir }: { atividade: AtividadeLivre; onAbrir: () => void }) {
  const nome = rotuloDaAtividade(atividade.atividade)
  return (
    <Cartao variante="livre" como="article" className="hoje-tela__livre">
      <button type="button" className="hoje-tela__livre-botao" onClick={onAbrir} aria-label={`${nome}, atividade livre às ${atividade.horario}, ${atividade.duracao_min} minutos. Editar`}>
        <span className="hoje-tela__livre-icone" aria-hidden="true">
          <Icone nome="livre" tamanho={20} />
        </span>
        <span className="hoje-tela__livre-texto" aria-hidden="true">
          <span className="hoje-tela__livre-nome">
            {nome} <Etiqueta>Livre</Etiqueta>
          </span>
          <span className="ui-dado hoje-tela__suave">{atividade.duracao_min} min · adicionada por você</span>
        </span>
        <span className="ui-dado" aria-hidden="true">
          {atividade.horario}
        </span>
      </button>
    </Cartao>
  )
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
}

export function HojeTela({
  data, plano, registroExistente, registrosAnteriores, planos, exercicios, atividades, onSalvarAtividade,
  onRemoverAtividade,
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
  const estado = estadoDoDia(refeicoes, registro, !!sessao)
  const atual = refeicaoAtual(refeicoes, registro, hora)
  const proxima = proximaRefeicao(refeicoes, registro, hora)

  const consumo = consumoDoDia(refeicoes, registro)
  const { restantes, acima } = kcalRestantes(plano.meta_calorica_diaria, consumo.kcal)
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
  const rotuloArco = "Calorias do dia"

  return (
    <div className={`hoje-tela${compacto ? " is-compacto" : ""}`}>
      <div className="hoje-tela__topo">
        <Hero
          estado={estado}
          compacto={compacto}
          eyebrow={eyebrow}
          titulo={TITULO_DO_ESTADO[estado]}
          subtitulo={subtituloDoDia(treino, refeicoes.length)}
          acao={
            <Link to="/perfil" className="hoje-tela__avatar" aria-label="Perfil">
              <Icone nome="perfil" tamanho={22} />
            </Link>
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
          <Cartao como="div" className="hoje-tela__resumo">
            <div className="hoje-tela__resumo-topo">
              <div className="hoje-tela__arco">
                <Arco
                  valor={consumo.kcal / plano.meta_calorica_diaria}
                  numero={restantes}
                  legenda="kcal restantes"
                  rotulo={rotuloArco}
                  tamanho={128}
                />
                {acima ? <Etiqueta tom="neutra">Acima da meta</Etiqueta> : null}
              </div>
              <div className="hoje-tela__pilares">
                <div className="hoje-tela__pilar">
                  <div className="hoje-tela__linha">
                    <span className="ui-corpo-ui hoje-tela__suave">Água</span>
                    <span className="ui-dado">
                      <span>{formatarLitros(aguaMl)}</span>{" "}
                      <span className="hoje-tela__suave">/ {formatarLitros(plano.meta_agua_diaria_ml)}</span>
                    </span>
                  </div>
                  <Copos cheios={copos.cheios} total={copos.total} />
                </div>
                <div className="hoje-tela__pilar">
                  <div className="hoje-tela__linha">
                    <span className="ui-corpo-ui hoje-tela__suave">Refeições</span>
                    <span className="ui-dado">
                      {seguidas} <span className="hoje-tela__suave">/ {refeicoes.length}</span>
                    </span>
                  </div>
                  <Marcadores feitos={seguidas} total={refeicoes.length} />
                </div>
              </div>
            </div>
            <div className="hoje-tela__agua-botoes">
              <Botao
                variante="secundario"
                aria-label={`Remover ${ML_POR_COPO} ml de água`}
                disabled={aguaMl <= 0}
                onClick={() => aplicar((r) => incrementarAgua(r, -ML_POR_COPO))}
              >
                −{ML_POR_COPO} ml
              </Botao>
              <Botao
                variante="secundario"
                icone="gota"
                aria-label={`Adicionar ${ML_POR_COPO} ml de água`}
                onClick={() => aplicar((r) => incrementarAgua(r, ML_POR_COPO))}
              >
                +{ML_POR_COPO} ml
              </Botao>
            </div>
            <div className="hoje-tela__macros">
              <BarraProgresso
                rotulo="Prot."
                valor={consumo.proteina_g}
                max={plano.meta_proteina_diaria_g}
                unidade="g"
              />
              <BarraProgresso
                rotulo="Carb."
                valor={consumo.carboidrato_g}
                max={plano.meta_carboidrato_diaria_g}
                unidade="g"
              />
              <BarraProgresso
                rotulo="Gord."
                valor={consumo.gordura_g}
                max={plano.meta_gordura_diaria_g}
                unidade="g"
              />
            </div>
          </Cartao>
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
              // Sem sessão no dia: o Jiu-jitsu (que o Plano não marca fora dos
              // dias de musculação) ganha cartão próprio, como na tela antiga.
              <Cartao como="article" className="hoje-tela__jj">
                <span className="ui-corpo-ui">Sem treino de musculação hoje.</span>
                <div className="hoje-tela__alternar">
                  <BotaoAlternar
                    feito={registro.jj_realizado === true}
                    rotulo="Jiu-jitsu"
                    onAlternar={() => aplicar((r) => definirJJ(r, r.jj_realizado !== true))}
                  />
                </div>
              </Cartao>
            )}
            {ordenarAtividades(atividades).map((atividade) => (
              <CartaoAtividadeLivre
                key={atividade.id}
                atividade={atividade}
                onAbrir={() => setAlvoAtividade({ editar: atividade })}
              />
            ))}
          </section>

          {plano.checklist_template.length > 0 ? (
            <section aria-labelledby="hoje-checklist-titulo">
              <Frontao nivel="secao" como="h2">
                <span id="hoje-checklist-titulo">Checklist</span>
              </Frontao>
              <Cartao como="div" className="hoje-tela__checklist">
                {plano.checklist_template.map((item) => (
                  <label key={item.id} className="hoje-tela__check">
                    <input
                      type="checkbox"
                      checked={registro.checklist[item.id] === true}
                      onChange={(e) => {
                        const marcado = e.target.checked
                        aplicar((r) => definirChecklistItem(r, item.id, marcado))
                      }}
                    />
                    <span className="ui-corpo-ui">{item.descricao}</span>
                  </label>
                ))}
              </Cartao>
            </section>
          ) : null}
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
