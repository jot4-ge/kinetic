// Tela Diário — identidade v2 (fase 6b da remodelagem, ADR-0020/0022/0025).
//
// Celular: Hero compacto e fixo (Voltar no lugar do avatar; à direita, o mês
// em vista: "DEZ 2026"), depois os meses, do mais recente ao mais antigo: o
// cabeçalho do mês (com "Ver mês", que abre o Calendário nesse mês) e um
// cartão com as linhas dos dias. Entre uma era e a anterior, o separador de
// era. No fim, "Carregar <mês>" (e a carga automática ao chegar perto).
//
// PC: Hero cheio, com a trilha "Perfil › Diário · Dezembro 2026" no eyebrow
// (sem Voltar) e as métricas do mês no pé; à direita, o cartão do mês
// (aderência, treinos, atividades, peso) e os atalhos (Calendário, Eras).
//
// Só leitura: a linha de um dia abre /dia/:data (hoje abre /hoje, ADR-0015);
// sequências de 3 ou mais dias sem Registro viram uma linha só, sem link.
//
// Lógica pura em diario-core.ts; aqui só composição.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Anel, Cartao, Etiqueta, Frontao, Hero, Icone, LinhaDia, LinhaNavegacao, Marca, Metrica } from "@/ui"
import { formatarPeso } from "@/features/progresso/progresso-core"
import { OBJETIVO_LABEL } from "@/features/perfil/perfil-core"
import { useVoltar } from "@/features/shell/useVoltar"
import { useCelular } from "@/features/shell/useCelular"
import { Trilha } from "@/features/shell/Trilha"
import type { ISODate } from "@/types"
import {
  chaveDoMes,
  descreverDia,
  descreverSemRegistro,
  mesAbreviado,
  mesAnteriorDaChave,
  mesPorExtenso,
  nomeDoMes,
  partesDaChave,
  periodoDaEra,
  resumirMesDoDiario,
  textoDaAtividade,
  tituloDoDia,
  tituloDoIntervalo,
  montarDiario,
  type AlcanceDoDiario,
  type ChaveMes,
  type DiaDoDiario,
  type DiasSemRegistro,
  type FontesDoDiario,
  type MesDoDiario,
  type ResumoDoMesDiario,
  type SeparadorDeEra,
} from "./diario-core"

// ─── Navegação: o state que o Diário leva consigo ──────────────────────────

/** Para abrir outra tela daqui e voltar ao mesmo ponto (navegacao-core, retorno). */
function useAbrir(mostradoDesde: ChaveMes | null) {
  const navigate = useNavigate()
  const { pathname, search, state } = useLocation()
  return (para: string, foco: ISODate | null = null) => {
    const anterior = typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {}
    const meu = { ...anterior, mesAte: mostradoDesde ?? undefined, foco: foco ?? undefined }
    navigate(para, { state: { origem: "/diario", retorno: { caminho: `${pathname}${search}`, state: meu } } })
  }
}

const sinal = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0")

/** "−0,6", "+1,2", "0" */
const variacaoDoPeso = (kg: number) => (kg === 0 ? "0" : `${kg > 0 ? "+" : "−"}${formatarPeso(Math.abs(kg))}`)

// ─── Peças ──────────────────────────────────────────────────────────────────

function LinhaDoDia({ dia, onAbrir }: { dia: DiaDoDiario; onAbrir: (para: string, foco: ISODate | null) => void }) {
  // O detalhe na tela traz até dois grupos do treino ("+N"); o leitor de
  // tela ouve a lista completa (treinoCompleto), no nome do link da linha.
  const partes = (treino: string | null) => {
    const lista: string[] = []
    if (dia.temRegistro || dia.hoje) {
      if (dia.refeicoesPrevistas > 0) lista.push(`Refeições ${dia.refeicoesSeguidas} de ${dia.refeicoesPrevistas}`)
      if (treino) lista.push(treino)
    } else {
      lista.push("Sem registro")
    }
    if (dia.inicioDeEra && dia.numeroEra !== null) lista.push(`início da era ${dia.numeroEra}`)
    return lista.join(" · ")
  }
  const curto = partes(dia.treino)
  const completo = partes(dia.treinoCompleto)
  const detalhe =
    curto === completo ? (
      curto
    ) : (
      <>
        <span aria-hidden="true">{curto}</span>
        <span className="visualmente-oculto">{completo}</span>
      </>
    )

  const marcas: ReactNode[] = dia.atividades.map((a, i) =>
    a.tipo === "jj-anterior" ? (
      <Marca key={`jj-${i}`} tracejada>
        {textoDaAtividade(a)}
      </Marca>
    ) : (
      <Marca key={a.atividade.id} tom="ouro" icone="livre">
        {textoDaAtividade(a)}
      </Marca>
    ),
  )
  if (dia.pesoKg !== null) {
    marcas.push(
      <Marca key="peso" icone="peso">
        {formatarPeso(dia.pesoKg)} kg
      </Marca>,
    )
  }

  const valor = dia.hoje ? "em andamento" : dia.aderenciaPct !== null ? `${dia.aderenciaPct}%` : null
  const href = dia.hoje ? "/hoje" : `/dia/${dia.data}`
  return (
    <LinhaDia
      href={href}
      onSelect={() => onAbrir(href, dia.hoje ? null : dia.data)}
      data={dia.data}
      anel={
        <Anel
          numero={Number(dia.data.slice(8))}
          refeicoes={dia.anel.refeicoes}
          treino={dia.anel.treino}
          agua={dia.anel.agua}
          hoje={dia.hoje}
        />
      }
      rotuloAnel={descreverDia(dia)}
      titulo={tituloDoDia(dia.data)}
      etiqueta={dia.hoje ? <Etiqueta tom="ouro">Hoje</Etiqueta> : undefined}
      valor={valor}
      valorDestaque={valor !== null}
      detalhe={detalhe}
      marcas={marcas.length > 0 ? marcas : undefined}
    />
  )
}

function LinhaSemRegistro({ linha }: { linha: DiasSemRegistro }) {
  return (
    <LinhaDia
      anel={<Anel numero={Number(linha.ate.slice(8))} refeicoes={0} agua={0} />}
      rotuloAnel={descreverSemRegistro(linha)}
      titulo={tituloDoIntervalo(linha.de, linha.ate)}
      detalhe={`sem registros, ${linha.dias} dias`}
    />
  )
}

/** "Era 1 · Bulk" e o período, com o ponto e o filete; a era que vem abaixo. */
function MarcoDeEra({ numero, objetivo, periodo, acao }: { numero: number; objetivo: string; periodo: string; acao?: ReactNode }) {
  return (
    <div className="diario__era">
      <span className="diario__era-ponto" aria-hidden="true" />
      <div className="diario__era-texto">
        <p className="diario__era-titulo">
          Era {numero} · {objetivo}
        </p>
        <p className="diario__era-periodo">{periodo}</p>
      </div>
      <span className="diario__era-filete" aria-hidden="true" />
      {acao}
    </div>
  )
}

function Separador({ era, hoje }: { era: SeparadorDeEra; hoje: ISODate }) {
  return <MarcoDeEra numero={era.numero} objetivo={OBJETIVO_LABEL[era.objetivo]} periodo={periodoDaEra(era.inicio, era.fim, hoje)} />
}

function Mes({
  mes,
  hoje,
  onAbrir,
}: {
  mes: MesDoDiario
  hoje: ISODate
  onAbrir: (para: string, foco: ISODate | null) => void
}) {
  const { ano } = partesDaChave(mes.chave)
  const titulo = ano === Number(hoje.slice(0, 4)) ? nomeDoMes(mes.chave) : mesPorExtenso(mes.chave)
  const idTitulo = `diario-mes-${mes.chave}`
  const verMes = `/calendario?mes=${mes.chave}`
  return (
    <section className="diario__mes" data-mes={mes.chave} aria-labelledby={idTitulo}>
      <div className="diario__mes-cabeca">
        <Frontao nivel="secao" como="h2" className="diario__mes-titulo">
          <span id={idTitulo}>{titulo}</span>
        </Frontao>
        <a
          href={verMes}
          className="diario__ver-mes"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            onAbrir(verMes, null)
          }}
        >
          Ver mês<span className="visualmente-oculto"> de {mesPorExtenso(mes.chave).toLowerCase()} no calendário</span>
          <Icone nome="seta" tamanho={16} />
        </a>
      </div>
      {mes.blocos.map((bloco, i) =>
        bloco.tipo === "era" ? (
          <Separador key={`era-${bloco.numero}`} era={bloco} hoje={hoje} />
        ) : (
          <Cartao key={`linhas-${i}`} como="div" className="diario__cartao">
            <ul className="diario__linhas">
              {bloco.linhas.map((linha) => (
                <li key={linha.tipo === "dia" ? linha.data : `sem-${linha.de}`} className="diario__linha">
                  {linha.tipo === "dia" ? <LinhaDoDia dia={linha} onAbrir={onAbrir} /> : <LinhaSemRegistro linha={linha} />}
                </li>
              ))}
            </ul>
          </Cartao>
        ),
      )}
    </section>
  )
}

function MetricasHero({ resumo }: { resumo: ResumoDoMesDiario }) {
  return (
    <div className="segundo-nivel__metricas-hero">
      <Metrica rotulo="Dias registrados" valor={resumo.diasRegistrados} />
      <Metrica rotulo="Aderência" valor={resumo.aderenciaPct !== null ? `${resumo.aderenciaPct}%` : "—"} />
      <Metrica rotulo="Atividades" valor={resumo.atividades} />
    </div>
  )
}

function CartaoDoMes({ chave, resumo }: { chave: ChaveMes; resumo: ResumoDoMesDiario }) {
  return (
    <Cartao como="section" titulo={nomeDoMes(chave)} className="diario__resumo">
      <div className="diario__resumo-grade">
        <Metrica
          rotulo="Aderência"
          valor={resumo.aderenciaPct !== null ? `${resumo.aderenciaPct}%` : "—"}
          nota={resumo.deltaPts !== null ? `${sinal(resumo.deltaPts)} pts` : "no mês"}
          destaque
        />
        <Metrica rotulo="Treinos" valor={resumo.treinosFeitos} nota={`de ${resumo.treinosPlanejados}`} />
        <Metrica rotulo="Atividades" valor={resumo.atividades} nota={resumo.atividades === 1 ? "livre" : "livres"} />
        <Metrica
          rotulo="Peso"
          valor={resumo.variacaoPesoKg !== null ? variacaoDoPeso(resumo.variacaoPesoKg) : "—"}
          nota="kg no mês"
        />
      </div>
    </Cartao>
  )
}

// ─── Rolagem: o mês em vista (eyebrow do Hero compacto) e a carga automática ─

function useMesEmVista(ativo: boolean, padrao: ChaveMes | null, chaveDosMeses: string): ChaveMes | null {
  const [mes, setMes] = useState<ChaveMes | null>(null)
  useEffect(() => {
    if (!ativo) return
    let quadro = 0
    const medir = () => {
      quadro = 0
      const limite = (document.querySelector(".segundo-nivel__topo")?.getBoundingClientRect().bottom ?? 0) + 8
      let atual: string | null = null
      for (const el of document.querySelectorAll<HTMLElement>("[data-mes]")) {
        if (el.getBoundingClientRect().top <= limite) atual = el.dataset.mes ?? null
      }
      setMes(atual)
    }
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir)
    }
    medir()
    window.addEventListener("scroll", agendar, { passive: true })
    return () => {
      window.removeEventListener("scroll", agendar)
      if (quadro) cancelAnimationFrame(quadro)
    }
  }, [ativo, chaveDosMeses])
  return mes ?? padrao
}

function Sentinela({ onVisivel, chave }: { onVisivel: () => void; chave: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const chamar = useRef(onVisivel)
  useEffect(() => {
    chamar.current = onVisivel
  })
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    // Recriado a cada mês carregado: se a sentinela segue à vista, carrega o
    // próximo (até a tela encher); fora de vista, espera a rolagem.
    const io = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) chamar.current()
    }, { rootMargin: "240px 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [chave])
  return <div ref={ref} className="diario__sentinela" aria-hidden="true" />
}

// ─── Tela ───────────────────────────────────────────────────────────────────

export interface DiarioTelaProps {
  hoje: ISODate
  /** null: sem Plano nenhum (Diário vazio). */
  alcance: AlcanceDoDiario | null
  /** null enquanto a primeira carga não chega. */
  fontes: FontesDoDiario | null
  /** O mês mais antigo à mostra. */
  mostradoDesde: ChaveMes | null
  carregando: boolean
  /** Linha que recebe o foco ao chegar (volta de um dia). */
  foco: ISODate | null
  onCarregarMais: () => void
}

export function DiarioTela({ hoje, alcance, fontes, mostradoDesde, carregando, foco, onCarregarMais }: DiarioTelaProps) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const celular = useCelular()
  const voltar = useVoltar()
  const abrir = useAbrir(mostradoDesde)

  const topo = alcance ? chaveDoMes(alcance.ate) : chaveDoMes(hoje)
  const piso = alcance ? chaveDoMes(alcance.de) : topo

  const meses = useMemo(() => {
    if (!alcance || !fontes || !mostradoDesde) return []
    const { ano, mes } = partesDaChave(mostradoDesde)
    const desde = `${ano}-${String(mes).padStart(2, "0")}-01` as ISODate
    return montarDiario(fontes, desde > alcance.de ? desde : alcance.de, alcance.ate)
  }, [alcance, fontes, mostradoDesde])

  const resumo = useMemo(() => (fontes ? resumirMesDoDiario(topo, fontes) : null), [fontes, topo])

  const mesEmVista = useMesEmVista(celular, topo, meses.map((m) => m.chave).join())

  // Volta de um dia: o foco na linha tocada, uma vez, depois da carga.
  const focado = useRef(false)
  useEffect(() => {
    if (!foco || focado.current || meses.length === 0) return
    const el = document.querySelector<HTMLElement>(`[data-data="${foco}"]`)
    if (!el) return
    focado.current = true
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: "center" })
  }, [foco, meses])

  const proximo = mostradoDesde && mostradoDesde > piso ? mesAnteriorDaChave(mostradoDesde) : null
  const era = alcance?.era ?? null

  const eyebrow = celular ? (
    mesAbreviado(mesEmVista ?? topo)
  ) : (
    <Trilha
      passos={[{ rotulo: "Perfil", para: "/perfil" }, { rotulo: "Diário" }]}
      complemento={era ? `Era ${era.numero}` : mesPorExtenso(topo)}
    />
  )

  const verTudo = () => {
    const anterior = typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {}
    navigate("/diario", { state: { origem: anterior.origem, retorno: anterior.retorno } })
  }

  return (
    <div className="segundo-nivel diario">
      <div className="segundo-nivel__topo">
        <Hero
          estado="treino"
          compacto={celular}
          eyebrow={eyebrow}
          titulo="Diário"
          subtitulo="Dia a dia, do mais recente ao mais antigo"
          acao={
            <Link to={voltar.para} state={voltar.state} className="hoje-tela__avatar" aria-label={voltar.rotulo}>
              <Icone nome="voltar" tamanho={22} />
            </Link>
          }
          extra={!celular && resumo ? <MetricasHero resumo={resumo} /> : undefined}
        />
      </div>

      <div className="segundo-nivel__conteudo">
        <div className="segundo-nivel__coluna diario__lista">
          {era ? (
            <MarcoDeEra
              numero={era.numero}
              objetivo={OBJETIVO_LABEL[era.objetivo]}
              periodo={periodoDaEra(era.inicio, era.fim, hoje)}
              acao={
                <a
                  href="/diario"
                  className="diario__ver-tudo"
                  onClick={(e) => {
                    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                    e.preventDefault()
                    verTudo()
                  }}
                >
                  Ver tudo
                </a>
              }
            />
          ) : null}

          {!alcance ? (
            <Cartao como="section" className="diario__vazio">
              <p className="segundo-nivel__sem-margem segundo-nivel__suave">
                O Diário começa no primeiro dia do seu Plano.
              </p>
            </Cartao>
          ) : null}

          {meses.map((mes) => (
            <Mes key={mes.chave} mes={mes} hoje={hoje} onAbrir={abrir} />
          ))}

          {alcance && fontes ? (
            <div className="diario__mais">
              {proximo ? (
                <>
                  <Sentinela onVisivel={onCarregarMais} chave={mostradoDesde ?? ""} />
                  {/* O rótulo não muda durante a carga (o alvo segue o mesmo para o
                      leitor de tela); aria-busy diz que está carregando. */}
                  <button
                    type="button"
                    className="diario__carregar"
                    onClick={onCarregarMais}
                    disabled={carregando}
                    aria-busy={carregando}
                  >
                    Carregar {nomeDoMes(proximo).toLowerCase()}
                  </button>
                </>
              ) : (
                <p className="diario__fim">
                  {era ? `Início da era ${era.numero}` : "Início da jornada"} · {tituloDoDia(alcance.de)}
                </p>
              )}
            </div>
          ) : null}
        </div>

        {alcance && resumo ? (
          <div className="segundo-nivel__coluna segundo-nivel__so-pc">
            <CartaoDoMes chave={topo} resumo={resumo} />
            <Cartao como="section" className="diario__atalhos">
              <h2 className="visualmente-oculto">Atalhos</h2>
              <ul className="diario__atalhos-lista">
                <li>
                  <LinhaNavegacao
                    href={`/calendario?mes=${topo}`}
                    titulo="Ver mês no calendário"
                    icone="calendario"
                    onSelect={() => abrir(`/calendario?mes=${topo}`)}
                  />
                </li>
                <li>
                  <LinhaNavegacao href="/eras" titulo="Eras" icone="lista" onSelect={() => abrir("/eras")} />
                </li>
              </ul>
            </Cartao>
          </div>
        ) : null}
      </div>
    </div>
  )
}
