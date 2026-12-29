// Tela Semana na identidade v2 (fase 4 da remodelagem, ADR-0020/0022). Compõe
// só componentes de src/ui/; as derivações vêm de semana-core (puro, testado).
//
// Celular: Hero compacto (título e intervalo na mesma linha), faixa de sete
// dias, legenda, resumo em três cartões, Próximos dias e a lista do dia
// selecionado com "+ Adicionar atividade". PC (≥768px): Hero completo com três
// métricas, sete cartões de dia e, abaixo, a lista do dia e os Próximos dias
// lado a lado. CSS em src/styles/semana.css.
//
// Só leitura do Registro (decisão D11): a lista leva à Hoje ("Abrir Hoje") ou a
// /dia/:data ("Editar dia"); dia futuro é só a prévia do Plano. Grava-se aqui
// apenas Atividade livre (painel) e Rotina de treino (painel "Horário do treino").

import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Cartao, Etiqueta, Frontao, Hero, Icone, Metrica } from "@/ui"
import { AvatarPerfil } from "@/features/shell/AvatarPerfil"
import { diaDaSemanaDeISO } from "@/utils/data"
import { CABECALHOS_SEMANA, indiceDiaSemana } from "@/features/calendario/calendario-core"
import { planoVigenteEm } from "@/dominio/vigencia"
import { DIA_CURTO, avisoDeDesvio, horaDe, marcaDeDesvio } from "@/features/hoje/painel-core"
import type {
  AtividadeLivre, AtividadeLivreId, DiaDaSemana, Exercicio, ISODate, Plano, RegistroDeAderencia, RotinaDeTreino,
  Usuario,
} from "@/types"
import {
  detalheDoTreino, formatarDiaCurto, formatarDiaLongo, formatarIntervalo, itensDoDia, numeroDaSemana,
  planejarSemana, proximosDias, resumirSemanaPlanejada, semanaCumprida, tituloDoTreino, type ContextoSemana,
  temTreinoNoDia, TEXTO_DA_FALTA, type DiaPlanejado, type ItemDoDia, type ProximoDia,
} from "./semana-core"
import { rotuloDaAtividade } from "./atividade-livre-core"
import { PainelAtividade, type AlvoPainelAtividade } from "./PainelAtividade"
import { PainelHorarioTreino } from "./PainelHorarioTreino"

const CELULAR = "(max-width: 767px)"

function useCelular(): boolean {
  const [celular, setCelular] = useState(() => window.matchMedia(CELULAR).matches)
  useEffect(() => {
    const mq = window.matchMedia(CELULAR)
    const mudar = () => setCelular(mq.matches)
    mq.addEventListener("change", mudar)
    return () => mq.removeEventListener("change", mudar)
  }, [])
  return celular
}

const kcal = (n: number) => `${n.toLocaleString("pt-BR")} kcal`
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios)

// ─── Peças ──────────────────────────────────────────────────────────────────

// Descrição do dia para leitor de tela (a faixa e os cartões dizem por ícone).
function marcaDoDesvio(dia: DiaPlanejado) {
  return dia.plano ? marcaDeDesvio(dia.refeicoes, dia.plano.meta_calorica_diaria) : null
}

function descreverDia(dia: DiaPlanejado): string {
  const partes: string[] = [formatarDiaLongo(dia.data)]
  if (dia.momento === "hoje") partes.push("hoje")
  if (dia.treino && !temTreinoNoDia(dia)) partes.push("treino sem exercícios")
  else if (dia.treino) partes.push(dia.treinoFeito ? "treino feito" : "treino")
  else if (dia.plano) partes.push("descanso")
  if (dia.atividades.length > 0) {
    partes.push(`${dia.atividades.length} ${plural(dia.atividades.length, "atividade livre", "atividades livres")}`)
  }
  if (dia.cumprido) partes.push("dia cumprido")
  const desvio = marcaDoDesvio(dia)
  if (desvio) partes.push(desvio.rotulo)
  return partes.join(", ")
}

function MarcaDoDia({ dia }: { dia: DiaPlanejado }) {
  return (
    <span className="semana-tela__marca" aria-hidden="true">
      {temTreinoNoDia(dia) ? (
        <span className="semana-tela__marca-treino">
          <Icone nome="halter" tamanho={16} />
        </span>
      ) : dia.atividades.length === 0 ? (
        <span className="semana-tela__marca-descanso">–</span>
      ) : null}
      {dia.atividades.length > 0 ? (
        <span className="semana-tela__marca-livre">
          <Icone nome="livre" tamanho={16} />
        </span>
      ) : null}
    </span>
  )
}

// Desvio da kcal contra a meta, só quando passa da tolerância. Fica dentro do
// elemento aria-hidden do cartão/faixa: o leitor de tela recebe o mesmo dado
// por extenso no aria-label do botão (descreverDia).
// `reservar`: quando algum dia da semana tem desvio, os demais guardam a mesma
// linha vazia, para os números dos dias não se desalinharem na faixa.
function MarcaDesvio({ dia, reservar }: { dia: DiaPlanejado; reservar: boolean }) {
  const marca = marcaDoDesvio(dia)
  if (!marca) return reservar ? <span className="semana-tela__marca" aria-hidden="true" /> : null
  return (
    <span className="semana-tela__marca" aria-hidden="true">
      <Etiqueta tom="neutra">{marca.texto}</Etiqueta>
    </span>
  )
}

function FaixaDias({
  dias,
  selecionado,
  onSelecionar,
}: {
  dias: readonly DiaPlanejado[]
  selecionado: ISODate
  onSelecionar: (data: ISODate) => void
}) {
  const algumDesvio = dias.some((d) => marcaDoDesvio(d) !== null)
  return (
    <Cartao como="section" className="semana-tela__faixa">
      <h2 className="visualmente-oculto">Dias da semana</h2>
      <div className="semana-tela__faixa-dias">
        {dias.map((dia) => (
          <button
            key={dia.data}
            type="button"
            className={`semana-tela__faixa-dia${dia.data === selecionado ? " is-selecionado" : ""}${dia.momento === "hoje" ? " is-hoje" : ""}`}
            aria-pressed={dia.data === selecionado}
            aria-label={descreverDia(dia)}
            onClick={() => onSelecionar(dia.data)}
          >
            <span className="semana-tela__faixa-letra" aria-hidden="true">
              {CABECALHOS_SEMANA[indiceDiaSemana(dia.data)].curto}
            </span>
            <span className="semana-tela__faixa-numero" aria-hidden="true">
              {Number(dia.data.slice(8))}
            </span>
            <MarcaDoDia dia={dia} />
            <MarcaDesvio dia={dia} reservar={algumDesvio} />
            <span className={`semana-tela__ponto${dia.cumprido ? " is-cumprido" : ""}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      <Legenda />
    </Cartao>
  )
}

function Legenda() {
  return (
    <p className="ui-meta semana-tela__legenda">
      <span className="semana-tela__legenda-item">
        <span className="semana-tela__marca-treino" aria-hidden="true">
          <Icone nome="halter" tamanho={12} />
        </span>
        treino do plano
      </span>
      <span className="semana-tela__legenda-item">
        <span aria-hidden="true">–</span> descanso
      </span>
      <span className="semana-tela__legenda-item">
        <span className="semana-tela__marca-livre" aria-hidden="true">
          <Icone nome="livre" tamanho={12} />
        </span>
        atividade livre
      </span>
      <span className="semana-tela__legenda-item">
        <span className="semana-tela__ponto is-cumprido" aria-hidden="true" /> dia cumprido
      </span>
    </p>
  )
}

function CartaoDia({
  dia,
  selecionado,
  onSelecionar,
  onAdicionar,
}: {
  dia: DiaPlanejado
  selecionado: boolean
  onSelecionar: () => void
  onAdicionar: () => void
}) {
  const desvio = marcaDoDesvio(dia)
  return (
    <li
      className={`semana-tela__cartao-dia${selecionado ? " is-selecionado" : ""}${dia.momento === "hoje" ? " is-hoje" : ""}`}
    >
      <button type="button" className="semana-tela__cartao-dia-botao" aria-pressed={selecionado} aria-label={descreverDia(dia)} onClick={onSelecionar}>
        <span className="semana-tela__cartao-dia-topo" aria-hidden="true">
          <span>{DIA_CURTO[indiceDiaSemana(dia.data)]}</span>
          <span className="semana-tela__cartao-dia-numero">{Number(dia.data.slice(8))}</span>
        </span>
        {dia.treino ? (
          <span
            className={`semana-tela__bloco semana-tela__bloco--${temTreinoNoDia(dia) ? "treino" : "descanso"}`}
            aria-hidden="true"
          >
            <span className="semana-tela__bloco-titulo">Treino</span>
            <span className="ui-dado semana-tela__suave">
              {[dia.treino.falta ? TEXTO_DA_FALTA[dia.treino.falta] : dia.treino.nome, dia.treino.horario].filter(Boolean).join(" · ")}
            </span>
          </span>
        ) : dia.plano ? (
          <span className="semana-tela__bloco semana-tela__bloco--descanso" aria-hidden="true">
            Descanso
          </span>
        ) : null}
        {dia.atividades.map((a) => (
          <span key={a.id} className="semana-tela__bloco semana-tela__bloco--livre" aria-hidden="true">
            <span className="semana-tela__bloco-titulo">{rotuloDaAtividade(a.atividade)}</span>
            <span className="ui-dado semana-tela__suave">{a.horario}</span>
          </span>
        ))}
        {dia.kcalPrevistas !== null ? (
          <span className="semana-tela__bloco semana-tela__bloco--refeicoes" aria-hidden="true">
            <span className="semana-tela__suave">refeições</span>
            <span className="ui-dado">{kcal(dia.kcalPrevistas)}</span>
            {desvio ? <Etiqueta tom="neutra">{desvio.texto}</Etiqueta> : null}
          </span>
        ) : null}
        <span className={`semana-tela__ponto${dia.cumprido ? " is-cumprido" : ""}`} aria-hidden="true" />
      </button>
      <button type="button" className="semana-tela__mais-atividade" onClick={onAdicionar}>
        <span aria-hidden="true">+ atividade</span>
        <span className="visualmente-oculto">Adicionar atividade em {formatarDiaLongo(dia.data)}</span>
      </button>
    </li>
  )
}

function IconeItem({ tipo }: { tipo: "treino" | "livre" | "descanso" }) {
  return (
    <span className={`semana-tela__icone semana-tela__icone--${tipo}`} aria-hidden="true">
      <Icone nome={tipo === "treino" ? "halter" : tipo === "livre" ? "livre" : "lua"} tamanho={20} />
    </span>
  )
}

function DataItem({ data }: { data: ISODate }) {
  return (
    <span className="semana-tela__data" aria-hidden="true">
      <span className="semana-tela__data-dia">{DIA_CURTO[indiceDiaSemana(data)]}</span>
      <span className="semana-tela__data-numero">{Number(data.slice(8))}</span>
    </span>
  )
}

function ProximosDias({
  proximos,
  onTreino,
  onAtividade,
}: {
  proximos: readonly ProximoDia[]
  onTreino: (data: ISODate) => void
  onAtividade: (atividade: AtividadeLivre) => void
}) {
  return (
    <section className="semana-tela__proximos" aria-labelledby="semana-proximos-titulo">
      <Frontao nivel="secao" como="h2">
        <span id="semana-proximos-titulo">Próximos dias</span>
      </Frontao>
      <ul className="semana-tela__lista-proximos">
        {proximos.flatMap((dia) =>
          dia.itens.map((item, i) => {
            const chave = `${dia.data}-${i}`
            const leitor = formatarDiaLongo(dia.data)
            if (item.tipo === "descanso") {
              return (
                <li key={chave} className="semana-tela__proximo">
                  <DataItem data={dia.data} />
                  <IconeItem tipo="descanso" />
                  <span className="semana-tela__proximo-texto">
                    <span className="visualmente-oculto">{leitor}: </span>
                    <span className="semana-tela__proximo-titulo">Descanso</span>
                    <span className="ui-dado semana-tela__suave">sem treino no plano</span>
                  </span>
                </li>
              )
            }
            // Sessão vazia: nada a fazer, então sem horário a definir.
            if (item.tipo === "treino" && item.treino.falta === "sem-exercicios") {
              return (
                <li key={chave} className="semana-tela__proximo">
                  <DataItem data={dia.data} />
                  <IconeItem tipo="descanso" />
                  <span className="semana-tela__proximo-texto">
                    <span className="visualmente-oculto">{leitor}: </span>
                    <span className="semana-tela__proximo-titulo">{tituloDoTreino(item.treino)}</span>
                  </span>
                </li>
              )
            }
            if (item.tipo === "treino") {
              const detalhe = detalheDoTreino(item.treino)
              return (
                <li key={chave}>
                  <button type="button" className="semana-tela__proximo" onClick={() => onTreino(dia.data)}>
                    <DataItem data={dia.data} />
                    <IconeItem tipo="treino" />
                    <span className="semana-tela__proximo-texto">
                      <span className="visualmente-oculto">{leitor}: </span>
                      <span className="semana-tela__proximo-titulo">{tituloDoTreino(item.treino)}</span>
                      {detalhe ? <span className="ui-dado semana-tela__suave">{detalhe}</span> : null}
                    </span>
                    <span className="ui-dado semana-tela__hora">{item.treino.horario ?? "definir horário"}</span>
                  </button>
                </li>
              )
            }
            const a = item.atividade
            return (
              <li key={chave}>
                <button type="button" className="semana-tela__proximo semana-tela__proximo--livre" onClick={() => onAtividade(a)}>
                  <DataItem data={dia.data} />
                  <IconeItem tipo="livre" />
                  <span className="semana-tela__proximo-texto">
                    <span className="visualmente-oculto">{leitor}: </span>
                    <span className="semana-tela__proximo-titulo">
                      {rotuloDaAtividade(a.atividade)} <Etiqueta>Livre</Etiqueta>
                    </span>
                    <span className="ui-dado semana-tela__suave">{a.duracao_min} min · adicionada por você</span>
                  </span>
                  <span className="ui-dado semana-tela__hora">{a.horario}</span>
                </button>
              </li>
            )
          }),
        )}
      </ul>
    </section>
  )
}

function StatusRefeicao({ item }: { item: Extract<ItemDoDia, { tipo: "refeicao" }> }) {
  if (item.status === "Seguiu") {
    return (
      <span className="semana-tela__status is-seguiu" aria-hidden="true">
        <Icone nome="check" tamanho={12} />
      </span>
    )
  }
  return <span className={`semana-tela__status${item.atual ? " is-atual" : ""}`} aria-hidden="true" />
}

function ListaDoDia({
  dia,
  hora,
  onTreino,
  onAtividade,
  onAdicionar,
}: {
  dia: DiaPlanejado
  hora: string
  onTreino: () => void
  onAtividade: (atividade: AtividadeLivre) => void
  onAdicionar: () => void
}) {
  const itens = itensDoDia(dia, dia.momento === "hoje" ? hora : null)
  const aviso = dia.plano ? avisoDeDesvio(dia.refeicoes, dia.plano.meta_calorica_diaria) : null
  const idTitulo = "semana-dia-titulo"
  return (
    <Cartao como="section" className="semana-tela__dia">
      <div className="semana-tela__linha">
        <Frontao nivel="secao" como="h2">
          <span id={idTitulo}>{formatarDiaCurto(dia.data)}</span>
        </Frontao>
        {dia.momento === "hoje" ? <Etiqueta>Hoje</Etiqueta> : null}
        {dia.momento === "futuro" ? <Etiqueta tom="neutra">Prévia</Etiqueta> : null}
      </div>
      {!dia.plano ? (
        <p className="ui-corpo-ui semana-tela__suave semana-tela__sem-margem">Dia anterior ao seu primeiro Plano.</p>
      ) : null}
      {itens.length > 0 ? (
        <ul className="semana-tela__itens" aria-labelledby={idTitulo}>
          {itens.map((item) => {
            if (item.tipo === "refeicao") {
              return (
                <li key={`r-${item.refeicao.id}`} className={`semana-tela__item${item.atual ? " is-atual" : ""}`}>
                  <span className="ui-dado semana-tela__item-hora">{item.horario}</span>
                  <StatusRefeicao item={item} />
                  <span className="semana-tela__item-texto">
                    <span className="semana-tela__item-nome">
                      {item.refeicao.nome}
                      {item.status === "Seguiu" ? <span className="visualmente-oculto"> — seguiu</span> : null}
                      {item.status === "NaoSeguiu" ? <Etiqueta tom="neutra">Não seguiu</Etiqueta> : null}
                      {item.atual && item.status === null ? <span className="visualmente-oculto"> — agora</span> : null}
                    </span>
                    {item.kcal !== null ? (
                      <span className="ui-dado semana-tela__suave">
                        {kcal(item.kcal)}
                        {item.porcao ? ` · ${item.porcao}` : ""}
                      </span>
                    ) : null}
                  </span>
                </li>
              )
            }
            if (item.tipo === "treino" && item.treino.falta === "sem-exercicios") {
              return (
                <li key="treino" className="semana-tela__item">
                  <span className="ui-dado semana-tela__item-hora">—</span>
                  <span aria-hidden="true" />
                  <span className="semana-tela__item-texto">
                    <span className="semana-tela__item-nome semana-tela__suave">{tituloDoTreino(item.treino)}</span>
                  </span>
                </li>
              )
            }
            if (item.tipo === "treino") {
              const detalhe = [detalheDoTreino(item.treino), item.horario ? "" : "definir horário"].filter(Boolean).join(" · ")
              return (
                <li key="treino">
                  <button type="button" className="semana-tela__item semana-tela__item--treino" onClick={onTreino}>
                    <span className="ui-dado semana-tela__item-hora">{item.horario ?? "—"}</span>
                    <span className={`semana-tela__status semana-tela__status--treino${item.feito ? " is-feito" : ""}`} aria-hidden="true">
                      {item.feito ? <Icone nome="check" tamanho={12} /> : null}
                    </span>
                    <span className="semana-tela__item-texto">
                      <span className="semana-tela__item-nome semana-tela__item-nome--treino">
                        {tituloDoTreino(item.treino)}
                        {item.feito ? <span className="visualmente-oculto"> — feito</span> : null}
                      </span>
                      {detalhe ? <span className="ui-dado semana-tela__suave">{detalhe}</span> : null}
                    </span>
                  </button>
                </li>
              )
            }
            const a = item.atividade
            return (
              <li key={`a-${a.id}`}>
                <button type="button" className="semana-tela__item semana-tela__item--livre" onClick={() => onAtividade(a)}>
                  <span className="ui-dado semana-tela__item-hora">{a.horario}</span>
                  <span className="semana-tela__status semana-tela__status--livre" aria-hidden="true">
                    <Icone nome="livre" tamanho={12} />
                  </span>
                  <span className="semana-tela__item-texto">
                    <span className="semana-tela__item-nome">
                      {rotuloDaAtividade(a.atividade)} <Etiqueta>Livre</Etiqueta>
                    </span>
                    <span className="ui-dado semana-tela__suave">{a.duracao_min} min</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {aviso ? <p className="ui-meta semana-tela__suave semana-tela__sem-margem">{aviso}</p> : null}
      <button type="button" className="semana-tela__adicionar" onClick={onAdicionar}>
        <Icone nome="adicionar" tamanho={16} /> Adicionar atividade
      </button>
      {dia.momento === "hoje" ? (
        <Link to="/hoje" className="semana-tela__link">
          Abrir Hoje
        </Link>
      ) : dia.momento === "passado" && dia.plano ? (
        <Link to={`/dia/${dia.data}`} className="semana-tela__link">
          Editar dia
        </Link>
      ) : null}
    </Cartao>
  )
}

// ─── Tela ─────────────────────────────────────────────────────────────────────

export interface SemanaTelaProps {
  hoje: ISODate
  usuario: Usuario
  planos: readonly Plano[]
  registros: readonly RegistroDeAderencia[]
  atividades: readonly AtividadeLivre[]
  exercicios: ReadonlyMap<string, Exercicio>
  onSalvarAtividade: (atividade: AtividadeLivre) => Promise<void>
  onRemoverAtividade: (id: AtividadeLivreId) => Promise<void>
  onSalvarRotina: (rotina: RotinaDeTreino) => Promise<void>
}

export function SemanaTela({
  hoje, usuario, planos, registros, atividades, exercicios, onSalvarAtividade, onRemoverAtividade, onSalvarRotina,
}: SemanaTelaProps) {
  const celular = useCelular()
  const [selecionado, setSelecionado] = useState<ISODate>(hoje)
  const [alvoAtividade, setAlvoAtividade] = useState<AlvoPainelAtividade | null>(null)
  const [diaHorario, setDiaHorario] = useState<DiaDaSemana | null>(null)

  const ctx: ContextoSemana = { hoje, planos, registros, atividades, exercicios, rotina: usuario.rotina_treino }
  const dias = planejarSemana(ctx)
  const resumo = resumirSemanaPlanejada(dias)
  const proximos = proximosDias(ctx)
  const diaSelecionado = dias.find((d) => d.data === selecionado) ?? dias[0]
  const hora = horaDe(new Date())

  const planoAtual = planoVigenteEm(planos, hoje)
  const intervalo = formatarIntervalo(dias[0].data, dias[6].data)
  const eyebrow = planoAtual ? `${intervalo} · Semana ${numeroDaSemana(planoAtual, hoje)}` : intervalo

  const abrirHorario = (data: ISODate) => setDiaHorario(diaDaSemanaDeISO(data))
  const abrirAtividade = (atividade: AtividadeLivre) => setAlvoAtividade({ editar: atividade })

  const treinosTexto = `${resumo.treinosFeitos}/${resumo.treinosPlanejados}`
  const rotuloAtividades = plural(resumo.atividades, "atividade livre", "atividades livres")
  const rotuloDescansos = plural(resumo.descansos, "descanso", "descansos")

  return (
    <div className="semana-tela">
      <div className="semana-tela__topo">
        <Hero
          estado={semanaCumprida(dias) ? "cumprido" : "treino"}
          compacto={celular}
          eyebrow={eyebrow}
          titulo="Semana"
          subtitulo="Planeje o que vem sem mexer no seu Plano"
          acao={
            <AvatarPerfil nome={usuario.nome} />
          }
        />
        <div className="semana-tela__metricas">
          <Metrica rotulo="treinos" valor={treinosTexto} />
          <Metrica rotulo={rotuloAtividades} valor={resumo.atividades} />
          <Metrica rotulo={rotuloDescansos} valor={resumo.descansos} />
        </div>
      </div>

      <div className="semana-tela__grade">
        <div className="semana-tela__so-celular">
          <FaixaDias dias={dias} selecionado={selecionado} onSelecionar={setSelecionado} />
          <ul className="semana-tela__resumo" aria-label="Resumo da semana">
            <li>
              <Cartao como="div">
                <Metrica rotulo="treinos" valor={treinosTexto} />
              </Cartao>
            </li>
            <li>
              <Cartao como="div">
                <Metrica rotulo={rotuloAtividades} valor={resumo.atividades} />
              </Cartao>
            </li>
            <li>
              <Cartao como="div">
                <Metrica rotulo={rotuloDescansos} valor={resumo.descansos} />
              </Cartao>
            </li>
          </ul>
        </div>

        <section className="semana-tela__esta-semana" aria-labelledby="semana-esta-titulo">
          <div className="semana-tela__linha">
            <Frontao nivel="secao" como="h2">
              <span id="semana-esta-titulo">Esta semana</span>
            </Frontao>
            <span className="ui-dado semana-tela__suave semana-tela__so-pc">
              {resumo.treinosFeitos} de {resumo.treinosPlanejados} treinos feitos · {resumo.atividades} {rotuloAtividades}
            </span>
          </div>
          <ul className="semana-tela__cartoes-dia semana-tela__so-pc">
            {dias.map((dia) => (
              <CartaoDia
                key={dia.data}
                dia={dia}
                selecionado={dia.data === selecionado}
                onSelecionar={() => setSelecionado(dia.data)}
                onAdicionar={() => setAlvoAtividade({ nova: dia.data })}
              />
            ))}
          </ul>
          <Link to="/calendario" className="semana-tela__ver-mes">
            <Icone nome="calendario" tamanho={16} /> Ver mês
          </Link>
        </section>

        <div className="semana-tela__area-proximos">
          <ProximosDias proximos={proximos} onTreino={abrirHorario} onAtividade={abrirAtividade} />
        </div>

        <div className="semana-tela__area-dia">
          <ListaDoDia
            dia={diaSelecionado}
            hora={hora}
            onTreino={() => abrirHorario(diaSelecionado.data)}
            onAtividade={abrirAtividade}
            onAdicionar={() => setAlvoAtividade({ nova: diaSelecionado.data })}
          />
        </div>
      </div>

      <PainelAtividade
        alvo={alvoAtividade}
        onFechar={() => setAlvoAtividade(null)}
        onSalvar={onSalvarAtividade}
        onRemover={onRemoverAtividade}
      />
      <PainelHorarioTreino
        dia={diaHorario}
        rotina={usuario.rotina_treino}
        onFechar={() => setDiaHorario(null)}
        onSalvar={onSalvarRotina}
      />
    </div>
  )
}

