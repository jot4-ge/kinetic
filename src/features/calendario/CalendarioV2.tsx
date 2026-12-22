// Tela Calendário v2 — identidade v2 (fase 6b da remodelagem, ADR-0020/0022/0025).
//
// Celular: Hero compacto e fixo (Voltar; à direita, "dez 2026"), as contagens
// do mês (completos, parciais, faltas), a grade com um Anel por dia e a coluna
// "SEM" (aderência da semana), o "Como ler" e o painel do dia. PC: Hero cheio,
// com a trilha e as contagens no pé; à direita, o "Como ler" e o painel do dia.
//
// O painel mostra hoje (ou o dia ativo do mês exibido) e muda com o foco do
// teclado ou o ponteiro sobre um dia: uma barra por meta (refeições, treino,
// água). Sem checklist e sem a linha antiga de jiu-jítsu (ADR-0025: ficam em
// /dia/:data e no Diário).
//
// Teclado igual ao do Calendário antigo: table[role=grid] com roving tabindex,
// setas, Home/End, PageUp/PageDown; dias futuros com aria-disabled (focáveis,
// anunciados como desabilitados). Clicar abre o dia.
//
// Divergências declaradas em relação às imagens (Cal-3, Cal-pc3): a aderência
// é a de refeições (a mesma do Progresso e do Diário), não a das imagens; os
// números do Hero e da coluna SEM saem dos dados, não do desenho.
//
// Lógica pura em calendario-mes-core.ts, calendario-core.ts e diario-core.ts.

import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { Anel, Cartao, Etiqueta, Hero, Icone } from "@/ui"
import { useVoltar } from "@/features/shell/useVoltar"
import { useCelular } from "@/features/shell/useCelular"
import { Trilha } from "@/features/shell/Trilha"
import { rotaDoCaminho } from "@/features/shell/navegacao-core"
import { descreverMetas, diaDoDiario, mesAbreviado, type FontesDoDiario } from "@/features/diario/diario-core"
import type { Exercicio, ISODate, Plano, RegistroDeAderencia, RotinaDeTreino } from "@/types"
import {
  CABECALHOS_SEMANA,
  diasNoMes,
  ehDataFutura,
  gerarGradeMes,
  indiceDiaSemana,
  mesAnterior,
  mesDe,
  mesProximo,
  partesRotuloMes,
  primeiroDia,
  rotuloMes,
  somarDias,
  type MesAno,
} from "./calendario-core"
import { aderenciaDaSemana, barrasDoDia, contarDiasDoMes, type BarraDoDia, type ContagensDoMes } from "./calendario-mes-core"

const MESES_LONGOS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
] as const
const SEMANA_LONGA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"] as const
const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const

// "11 de dezembro de 2026, sexta-feira" — a data por extenso para o leitor de tela.
function rotuloDataCompleto(data: ISODate): string {
  const [ano, mes, dia] = data.split("-").map(Number)
  return `${dia} de ${MESES_LONGOS[mes - 1]} de ${ano}, ${SEMANA_LONGA[indiceDiaSemana(data)]}`
}

// "Sex · 11 dez" — título do painel do dia.
function tituloDoPainel(data: ISODate): string {
  const [, mes, dia] = data.split("-").map(Number)
  return `${SEMANA_CURTA[indiceDiaSemana(data)]} · ${dia} ${MES_CURTO[mes - 1]}`
}

const chaveDe = (m: MesAno) => `${m.ano}-${String(m.mes).padStart(2, "0")}`
const noMes = (data: ISODate, m: MesAno) => {
  const d = mesDe(data)
  return d.ano === m.ano && d.mes === m.mes
}

// O primeiro passo da trilha é quem abriu o Calendário (Perfil, Semana,
// Progresso ou Diário): o mesmo destino do Voltar no celular.
const NOME_DA_ORIGEM: Record<string, string> = {
  "/perfil": "Perfil",
  "/semana": "Semana",
  "/progresso": "Progresso",
  "/diario": "Diário",
  "/eras": "Eras",
}

// ─── Peças ──────────────────────────────────────────────────────────────────

function Contagens({ contagens, className }: { contagens: ContagensDoMes; className?: string }) {
  const itens = [
    { valor: contagens.completos, rotulo: contagens.completos === 1 ? "completo" : "completos", tom: "is-ouro" },
    { valor: contagens.parciais, rotulo: contagens.parciais === 1 ? "parcial" : "parciais", tom: "" },
    { valor: contagens.faltas, rotulo: contagens.faltas === 1 ? "falta" : "faltas", tom: "" },
  ]
  return (
    <ul className={`calendario-v2__contagens ${className ?? ""}`} aria-label="Dias do mês">
      {itens.map((i) => (
        <li key={i.rotulo} className="calendario-v2__contagem">
          <span className={`calendario-v2__contagem-valor ${i.tom}`}>{i.valor}</span>
          <span className="calendario-v2__contagem-rotulo">{i.rotulo}</span>
        </li>
      ))}
    </ul>
  )
}

function ComoLer() {
  return (
    <div className="calendario-v2__como">
      <Cartao como="section" className="calendario-v2__legenda">
        <h2 className="calendario-v2__legenda-titulo">Como ler</h2>
        <div className="calendario-v2__legenda-corpo">
          <ul className="calendario-v2__pilares">
            <li><span className="calendario-v2__traco is-refeicoes" aria-hidden="true" />Refeições</li>
            <li><span className="calendario-v2__traco is-treino" aria-hidden="true" />Treino</li>
            <li><span className="calendario-v2__traco is-agua" aria-hidden="true" />Água</li>
          </ul>
          <ul className="calendario-v2__exemplos">
            <li>
              <span aria-hidden="true"><Anel refeicoes treino agua tamanho={36} /></span>
              Completo
            </li>
            <li>
              <span aria-hidden="true"><Anel refeicoes={0.6} treino={false} agua={0.5} tamanho={36} /></span>
              Parcial
            </li>
            <li>
              <span aria-hidden="true"><Anel refeicoes agua tamanho={36} /></span>
              Descanso
            </li>
          </ul>
        </div>
      </Cartao>
      <p className="calendario-v2__nota">
        Cada anel tem um arco por meta do dia. Arco colorido = cumprido; vazio = pendente. Dia de descanso não tem arco
        de treino.
      </p>
    </div>
  )
}

function LinhaDaBarra({ barra }: { barra: BarraDoDia }) {
  return (
    <li className="calendario-v2__barra">
      <div className="calendario-v2__barra-texto">
        <span className={`calendario-v2__ponto is-${barra.pilar}`} aria-hidden="true" />
        <span className="calendario-v2__barra-rotulo">{barra.rotulo}</span>
        <span className="calendario-v2__barra-valor">{barra.valor}</span>
      </div>
      {barra.fracao !== null ? (
        <div className="calendario-v2__trilha" aria-hidden="true">
          <div className={`calendario-v2__preenchimento is-${barra.pilar}`} style={{ width: `${Math.round(barra.fracao * 100)}%` }} />
        </div>
      ) : null}
    </li>
  )
}

function PainelDoDia({ data, hoje, barras, temPlano }: { data: ISODate; hoje: ISODate; barras: readonly BarraDoDia[] | null; temPlano: boolean }) {
  const futuro = ehDataFutura(data, hoje)
  let vazio: string | null = null
  if (futuro) vazio = "Dia futuro — ainda não é registrável."
  else if (!temPlano) vazio = "Sem plano neste dia."
  else if (barras && barras.length === 0) vazio = "Sem registro."
  return (
    <Cartao como="section" className="calendario-v2__painel" variante={data === hoje ? "destaque" : "padrao"}>
      <div className="calendario-v2__painel-cabeca">
        <h2 className="calendario-v2__painel-titulo">{tituloDoPainel(data)}</h2>
        {data === hoje ? <Etiqueta tom="ouro">Hoje</Etiqueta> : null}
      </div>
      {vazio ? (
        <p className="calendario-v2__painel-vazio">{vazio}</p>
      ) : barras ? (
        <ul className="calendario-v2__barras">
          {barras.map((b) => (
            <LinhaDaBarra key={b.pilar} barra={b} />
          ))}
        </ul>
      ) : null}
    </Cartao>
  )
}

// ─── Tela ───────────────────────────────────────────────────────────────────

export interface CalendarioV2Props {
  hoje: ISODate
  mes: MesAno
  planos: readonly Plano[]
  exercicios: ReadonlyMap<string, Exercicio>
  rotina?: RotinaDeTreino
  /** Registros do mês exibido; null enquanto carrega. */
  registros: readonly RegistroDeAderencia[] | null
  onIrParaMes: (mes: MesAno) => void
  onAbrirDia: (data: ISODate) => void
}

export function CalendarioV2({ hoje, mes, planos, exercicios, rotina, registros, onIrParaMes, onAbrirDia }: CalendarioV2Props) {
  const celular = useCelular()
  const voltar = useVoltar()

  // Dia ativo (roving tabindex): sempre dentro do mês exibido. Fora dele (o
  // mês mudou pelos botões ou pela URL), hoje se cair no mês, senão o dia 1.
  const [dataAtiva, setDataAtiva] = useState<ISODate>(hoje)
  const padrao = noMes(hoje, mes) ? hoje : primeiroDia(mes.ano, mes.mes)
  const ativa = noMes(dataAtiva, mes) ? dataAtiva : padrao
  const [dataEmFoco, setDataEmFoco] = useState<ISODate | null>(null)
  const [dataSobPonteiro, setDataSobPonteiro] = useState<ISODate | null>(null)

  const gradeRef = useRef<HTMLTableElement>(null)
  const deveFocarRef = useRef(false)

  // Move o foco para o dia ativo só quando a navegação partiu do teclado.
  useEffect(() => {
    if (!deveFocarRef.current) return
    deveFocarRef.current = false
    gradeRef.current?.querySelector<HTMLButtonElement>(`[data-data="${ativa}"]`)?.focus()
  }, [ativa, mes.ano, mes.mes])

  const moverFoco = (nova: ISODate) => {
    deveFocarRef.current = true
    setDataAtiva(nova)
    if (!noMes(nova, mes)) onIrParaMes(mesDe(nova))
  }

  // Troca de mês pelos botões: não rouba o foco; o dia ativo vai para o padrão.
  const irParaMes = (novo: MesAno) => {
    setDataAtiva(noMes(hoje, novo) ? hoje : primeiroDia(novo.ano, novo.mes))
    onIrParaMes(novo)
  }

  function aoTeclar(e: React.KeyboardEvent) {
    switch (e.key) {
      case "ArrowRight": moverFoco(somarDias(ativa, 1)); break
      case "ArrowLeft": moverFoco(somarDias(ativa, -1)); break
      case "ArrowDown": moverFoco(somarDias(ativa, 7)); break
      case "ArrowUp": moverFoco(somarDias(ativa, -7)); break
      case "Home": moverFoco(somarDias(ativa, -indiceDiaSemana(ativa))); break
      case "End": moverFoco(somarDias(ativa, 6 - indiceDiaSemana(ativa))); break
      case "PageUp":
      case "PageDown": {
        const alvo = e.key === "PageUp" ? mesAnterior(mes) : mesProximo(mes)
        const dia = Math.min(Number(ativa.split("-")[2]), diasNoMes(alvo.ano, alvo.mes))
        moverFoco(somarDias(primeiroDia(alvo.ano, alvo.mes), dia - 1))
        break
      }
      default: return
    }
    e.preventDefault()
  }

  const grade = gerarGradeMes(mes.ano, mes.mes)
  const rotulo = rotuloMes(mes.ano, mes.mes)
  const partes = partesRotuloMes(mes.ano, mes.mes)
  const chave = chaveDe(mes)

  const fontes = useMemo<FontesDoDiario | null>(
    () => (registros ? { hoje, planos, registros, atividades: [], pesos: [], exercicios, rotina } : null),
    [hoje, planos, registros, exercicios, rotina],
  )
  const contagens = useMemo(
    () => (registros ? contarDiasDoMes(mes.ano, mes.mes, hoje, registros, planos) : null),
    [registros, mes.ano, mes.mes, hoje, planos],
  )

  // Painel: o dia sob foco, senão o do ponteiro, senão o ativo. Só dias do mês.
  const candidato = dataEmFoco ?? dataSobPonteiro
  const dataDoPainel = candidato && noMes(candidato, mes) ? candidato : ativa
  const registroDoPainel = registros?.find((r) => r.data === dataDoPainel) ?? null
  const barras = registros ? barrasDoDia(dataDoPainel, registroDoPainel, { hoje, planos, exercicios, rotina }) : null
  const diaDoPainel = fontes ? diaDoDiario(dataDoPainel, fontes) : null

  const origem = rotaDoCaminho(voltar.para)
  const subtitulo = !contagens
    ? undefined
    : noMes(hoje, mes)
      ? `${contagens.completos} ${contagens.completos === 1 ? "dia completo" : "dias completos"} até agora`
      : hoje < primeiroDia(mes.ano, mes.mes)
        ? "Mês ainda por vir"
        : `${contagens.completos} ${contagens.completos === 1 ? "dia completo" : "dias completos"} no mês`

  const eyebrow = celular ? (
    mesAbreviado(chave)
  ) : (
    <Trilha
      passos={[{ rotulo: NOME_DA_ORIGEM[origem] ?? "Semana", para: voltar.para, state: voltar.state }, { rotulo: "Calendário" }]}
      complemento={rotulo}
    />
  )

  return (
    <div className="segundo-nivel calendario-v2">
      <div className="segundo-nivel__topo">
        <Hero
          estado="treino"
          compacto={celular}
          eyebrow={eyebrow}
          titulo="Calendário"
          subtitulo={subtitulo}
          acao={
            <Link to={voltar.para} state={voltar.state} className="hoje-tela__avatar" aria-label={voltar.rotulo}>
              <Icone nome="voltar" tamanho={22} />
            </Link>
          }
          extra={!celular && contagens ? <Contagens contagens={contagens} className="is-hero" /> : undefined}
        />
      </div>

      <div className="segundo-nivel__conteudo">
        <div className="segundo-nivel__coluna">
          {contagens ? (
            <div className="segundo-nivel__so-celular">
              <Contagens contagens={contagens} />
            </div>
          ) : null}

          <Cartao como="section" className="calendario-v2__mes">
            <div className="calendario-v2__cabecalho">
              <button type="button" className="calendario-v2__nav" aria-label="Mês anterior" onClick={() => irParaMes(mesAnterior(mes))}>
                <span className="calendario-v2__seta-esq"><Icone nome="seta" tamanho={18} /></span>
              </button>
              <h2 className="calendario-v2__titulo-mes" aria-live="polite">
                {partes.mes} {partes.ano}
              </h2>
              <button type="button" className="calendario-v2__nav" aria-label="Próximo mês" onClick={() => irParaMes(mesProximo(mes))}>
                <Icone nome="seta" tamanho={18} />
              </button>
            </div>

            <table
              ref={gradeRef}
              className="calendario-v2__grade"
              role="grid"
              aria-label={`Calendário — ${rotulo}`}
              onKeyDown={aoTeclar}
              onFocus={(e) => {
                const data = (e.target as HTMLElement).dataset?.data
                if (data) setDataEmFoco(data as ISODate)
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDataEmFoco(null)
              }}
              onMouseLeave={() => setDataSobPonteiro(null)}
            >
              <thead>
                <tr role="row">
                  {CABECALHOS_SEMANA.map((c) => (
                    <th key={c.longo} role="columnheader" className="calendario-v2__col" scope="col">
                      <abbr title={c.longo}>{c.curto}</abbr>
                    </th>
                  ))}
                  <th role="columnheader" className="calendario-v2__col calendario-v2__col--sem" scope="col">
                    <abbr title="Aderência da semana">Sem</abbr>
                  </th>
                </tr>
              </thead>
              <tbody>
                {grade.map((semana, i) => {
                  const pctSemana = registros ? aderenciaDaSemana(semana, hoje, registros, planos) : null
                  return (
                    <tr key={i} role="row">
                      {semana.map((cel, j) => {
                        if (!cel) return <td key={j} role="gridcell" className="calendario-v2__celula is-vazia" />
                        const ehHoje = cel.data === hoje
                        const futuro = ehDataFutura(cel.data, hoje)
                        const dia = fontes && !futuro ? diaDoDiario(cel.data, fontes) : null
                        const comAnel = dia !== null && dia.anel.temPlano

                        let rotuloAria = rotuloDataCompleto(cel.data)
                        if (ehHoje) rotuloAria += ", hoje"
                        if (futuro) rotuloAria += ", dia futuro — não registrável"
                        else if (dia && !dia.anel.temPlano) rotuloAria += ", sem plano"
                        else if (dia) rotuloAria += `: ${descreverMetas(dia)}`

                        return (
                          <td key={j} role="gridcell" className="calendario-v2__celula">
                            <button
                              type="button"
                              className={`calendario-v2__dia${ehHoje ? " is-hoje" : ""}${futuro ? " is-futuro" : ""}`}
                              data-data={cel.data}
                              tabIndex={cel.data === ativa ? 0 : -1}
                              aria-label={rotuloAria}
                              aria-current={ehHoje ? "date" : undefined}
                              aria-disabled={futuro || undefined}
                              onMouseEnter={() => setDataSobPonteiro(cel.data)}
                              onClick={() => {
                                if (futuro) return
                                setDataAtiva(cel.data)
                                onAbrirDia(cel.data)
                              }}
                            >
                              {comAnel ? (
                                <span aria-hidden="true" className="calendario-v2__anel">
                                  <Anel
                                    numero={cel.dia}
                                    refeicoes={dia.anel.refeicoes}
                                    treino={dia.anel.treino}
                                    agua={dia.anel.agua}
                                    hoje={ehHoje}
                                    selecionado={cel.data === dataDoPainel && !ehHoje}
                                    tamanho={celular ? 40 : 52}
                                  />
                                </span>
                              ) : (
                                <span aria-hidden="true" className="calendario-v2__sem-anel">
                                  {cel.dia}
                                </span>
                              )}
                            </button>
                          </td>
                        )
                      })}
                      <td role="gridcell" className="calendario-v2__celula calendario-v2__semana">
                        {pctSemana !== null ? `${pctSemana}%` : <span aria-label="sem registro">–</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Cartao>

          <div className="segundo-nivel__so-celular">
            <ComoLer />
          </div>
          <div className="segundo-nivel__so-celular">
            <PainelDoDia data={dataDoPainel} hoje={hoje} barras={barras} temPlano={diaDoPainel?.anel.temPlano ?? true} />
          </div>
        </div>

        <div className="segundo-nivel__coluna segundo-nivel__so-pc">
          <ComoLer />
          <PainelDoDia data={dataDoPainel} hoje={hoje} barras={barras} temPlano={diaDoPainel?.anel.temPlano ?? true} />
        </div>
      </div>
    </div>
  )
}
