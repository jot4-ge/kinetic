// Tela Progresso na identidade v2 (fase 5 da remodelagem, ADR-0020/0022). Só
// composição de componentes de src/ui/; as derivações vêm de progresso-core
// (puras, testadas). CSS em src/styles/progresso.css.
//
// Celular: Hero (compacto e preso no topo depois de rolar, como na Hoje),
// seletor de período, cartão do peso, três métricas e Constância. PC (≥768px):
// o seletor sobe para o pé do Hero; peso e Constância à esquerda, métricas à
// direita.
//
// Fora do v1 (auditoria aprovada): meta de peso ("faltam N kg", linha
// tracejada) — o domínio não tem o campo; Recordes — dependem de registro de
// carga por exercício (docs/ideias.md).

import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Anel, Botao, Cartao, Escolha, Etiqueta, Frontao, GraficoLinha, Hero, Icone, Metrica } from "@/ui"
import type { ISODate, Plano, RegistroDeAderencia, RegistroDePeso } from "@/types"
import { formatarSequencia, sequenciaDeDias } from "@/features/hoje/painel-core"
import { sugerirNovoPlano, variacaoDesdeBase } from "./progresso-peso-core"
import {
  PERIODOS, PERIODO_PADRAO, descreverDiaConstancia, descricaoDoGrafico, diasDeConstancia, formatarPeriodo,
  formatarPeso, formatarPontos, formatarVariacao, intervaloDoPeriodo, pesoDoPeriodo, resumirAderencia,
  resumirKcal, resumirTreinos, rotuloDias, rotulosDoEixo, subtituloDoPeso, formatarDataCurta,
  type DiaConstancia, type Intervalo, type PesoDoPeriodo, type Periodo,
} from "./progresso-core"
import { PainelPeso } from "./PainelPeso"

// ─── Celular e rolagem ───────────────────────────────────────────────────────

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

function pxDaVariavel(nome: string): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(nome)) || 0
}

// Mesmo critério da Hoje: compacto quando só resta a altura compacta do Hero.
function useHeroCompacto(celular: boolean): boolean {
  const [compacto, setCompacto] = useState(false)
  useEffect(() => {
    if (!celular) return
    let quadro = 0
    const medir = () => {
      quadro = 0
      setCompacto(window.scrollY > pxDaVariavel("--hero-altura") - pxDaVariavel("--hero-altura-compacta"))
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
  }, [celular])
  // No PC o Hero nunca compacta; o valor guardado do celular é ignorado.
  return celular && compacto
}

const milhar = (n: number) => n.toLocaleString("pt-BR")
const paraXY = (p: { x: number; valor: number }) => ({ x: p.x, y: p.valor })

// ─── Peças ──────────────────────────────────────────────────────────────────

function SeletorPeriodo({ valor, onChange }: { valor: Periodo; onChange: (p: Periodo) => void }) {
  return (
    <Escolha
      rotulo="Período"
      opcoes={PERIODOS}
      valor={valor}
      onChange={onChange}
      colunas={4}
      variante="segmentada"
      className="progresso-tela__seletor"
    />
  )
}

function textoSemGrafico(peso: PesoDoPeriodo, intervalo: Intervalo): string {
  if (peso.ultimaPesagem === null) return "Nenhum peso registrado ainda. Registre o de hoje para começar a ver a tendência."
  if (peso.pesagens.length === 0) {
    const ultima = peso.ultimaPesagem
    return `Sem pesagens nos últimos ${rotuloDias(intervalo.dias)}. A última foi ${formatarPeso(ultima.peso_kg)} kg em ${formatarDataCurta(ultima.data)}.`
  }
  return "Uma pesagem no período. Registre outra para ver o gráfico."
}

function CartaoPeso({
  peso,
  intervalo,
  sugestao,
  onRegistrar,
}: {
  peso: PesoDoPeriodo
  intervalo: Intervalo
  sugestao: string | null
  onRegistrar: () => void
}) {
  const comGrafico = peso.pesagens.length >= 2
  return (
    <Cartao como="section" className="progresso-tela__peso">
      <div className="progresso-tela__peso-topo">
        <div className="progresso-tela__peso-valor">
          <h2 className="progresso-tela__rotulo">Peso · média móvel</h2>
          <p className="progresso-tela__numero">
            <span className="progresso-tela__numero-valor">{peso.atual !== null ? formatarPeso(peso.atual) : "—"}</span>
            {peso.atual !== null ? <span className="progresso-tela__numero-unidade">kg</span> : null}
          </p>
        </div>
        {peso.variacao !== null ? (
          <Etiqueta tom="ouro" className="progresso-tela__variacao">
            {formatarVariacao(peso.variacao)} · {rotuloDias(intervalo.dias)}
          </Etiqueta>
        ) : null}
      </div>

      {comGrafico ? (
        <GraficoLinha
          className="progresso-tela__grafico"
          pontos={peso.pesagens.map(paraXY)}
          linha={peso.media.map(paraXY)}
          dominioX={peso.dominioX}
          rotulosX={rotulosDoEixo(intervalo, peso.dominioX)}
          formatarY={(v) => String(v)}
          descricao={descricaoDoGrafico(peso, intervalo)}
        />
      ) : (
        <p className="ui-corpo-ui progresso-tela__suave progresso-tela__sem-grafico">{textoSemGrafico(peso, intervalo)}</p>
      )}

      <div className="progresso-tela__peso-pe">
        <Botao variante="secundario" icone="adicionar" onClick={onRegistrar}>
          Registrar peso
        </Botao>
      </div>

      {sugestao ? (
        <p className="progresso-tela__sugestao">
          {sugestao}{" "}
          <Link to="/onboarding" className="progresso-tela__link-inline">
            Gerar novo Plano
          </Link>
        </p>
      ) : null}
    </Cartao>
  )
}

function Metricas({
  intervalo,
  hoje,
  registros,
  planos,
}: {
  intervalo: Intervalo
  hoje: ISODate
  registros: readonly RegistroDeAderencia[]
  planos: readonly Plano[]
}) {
  const ctx = { hoje, registros, planos }
  const aderencia = resumirAderencia(intervalo, ctx)
  const treinos = resumirTreinos(intervalo, ctx)
  const kcal = resumirKcal(intervalo, ctx)

  return (
    <ul className="progresso-tela__metricas" aria-label="Resumo do período">
      <li>
        <Cartao como="div">
          <Metrica
            rotulo="Aderência"
            valor={aderencia.pct !== null ? `${aderencia.pct}%` : "—"}
            nota={aderencia.pct === null ? "sem dias com Plano" : aderencia.deltaPts !== null ? formatarPontos(aderencia.deltaPts) : undefined}
          />
        </Cartao>
      </li>
      <li>
        <Cartao como="div">
          <Metrica
            rotulo="Treinos"
            valor={treinos.planejados > 0 ? treinos.feitos : "—"}
            nota={treinos.planejados > 0 ? `de ${treinos.planejados}` : "nenhum previsto"}
          />
        </Cartao>
      </li>
      <li>
        <Cartao como="div">
          <Metrica
            rotulo="Kcal média"
            valor={kcal.media !== null ? milhar(kcal.media) : "—"}
            nota={
              kcal.meta !== null ? `${kcal.metaVaria ? "meta média" : "meta"} ${milhar(kcal.meta)}` : "sem refeições marcadas"
            }
          />
        </Cartao>
      </li>
    </ul>
  )
}

function AnelDoDia({ dia }: { dia: DiaConstancia }) {
  const anel = (
    <Anel
      numero={Number(dia.data.slice(8))}
      refeicoes={dia.refeicoes}
      treino={dia.treino}
      agua={dia.agua}
      hoje={dia.hoje}
    />
  )
  const classe = [
    "progresso-tela__dia",
    !dia.temPlano && "is-sem-plano",
    dia.temPlano && !dia.temRegistro && !dia.hoje && "is-sem-registro",
  ]
    .filter(Boolean)
    .join(" ")
  const descricao = descreverDiaConstancia(dia)
  if (!dia.temPlano) {
    return (
      <span className={classe} role="img" aria-label={descricao}>
        {anel}
      </span>
    )
  }
  return (
    <Link
      to={dia.hoje ? "/hoje" : `/dia/${dia.data}`}
      state={{ origem: "/progresso" }}
      className={classe}
      aria-label={descricao}
    >
      {anel}
    </Link>
  )
}

function Constancia({
  hoje,
  registros,
  planos,
}: {
  hoje: ISODate
  registros: readonly RegistroDeAderencia[]
  planos: readonly Plano[]
}) {
  const dias = diasDeConstancia({ hoje, registros, planos })
  const sequencia = sequenciaDeDias(hoje, registros, planos)
  return (
    <Cartao como="section" className="progresso-tela__constancia">
      <div className="progresso-tela__linha">
        <Frontao nivel="secao" como="h2">
          Constância
        </Frontao>
        {sequencia > 0 ? <span className="ui-dado progresso-tela__sequencia">{formatarSequencia(sequencia)}</span> : null}
      </div>
      <p className="ui-corpo-ui progresso-tela__suave progresso-tela__sem-margem">
        Últimas 4 semanas. Cada anel é um dia; cada arco, uma meta.
      </p>
      <ul className="progresso-tela__aneis">
        {dias.map((dia) => (
          <li key={dia.data}>
            <AnelDoDia dia={dia} />
          </li>
        ))}
      </ul>
      <p className="progresso-tela__legenda">
        <span className="progresso-tela__legenda-item">
          <span className="progresso-tela__traco progresso-tela__traco--refeicoes" aria-hidden="true" /> Refeições
        </span>
        <span className="progresso-tela__legenda-item">
          <span className="progresso-tela__traco progresso-tela__traco--treino" aria-hidden="true" /> Treino
        </span>
        <span className="progresso-tela__legenda-item">
          <span className="progresso-tela__traco progresso-tela__traco--agua" aria-hidden="true" /> Água
        </span>
      </p>
      <Link to="/calendario" state={{ origem: "/progresso" }} className="progresso-tela__abrir">
        Abrir calendário
        <span aria-hidden="true">›</span>
      </Link>
    </Cartao>
  )
}

// ─── Tela ─────────────────────────────────────────────────────────────────────

export interface ProgressoTelaProps {
  hoje: ISODate
  planos: readonly Plano[]
  registros: readonly RegistroDeAderencia[]
  pesos: readonly RegistroDePeso[]
  /** Peso de referência do Plano ativo (Usuario.peso_kg); null sem Plano ativo. */
  pesoBase: number | null
  onSalvarPeso: (registro: RegistroDePeso) => Promise<void>
}

function textoSugestao(pesos: readonly RegistroDePeso[], pesoBase: number | null): string | null {
  const maisRecente = [...pesos].sort((a, b) => b.data.localeCompare(a.data))[0] ?? null
  if (!maisRecente || pesoBase === null || !sugerirNovoPlano(maisRecente, pesoBase)) return null
  const { diferencaKg, diferencaPct } = variacaoDesdeBase(maisRecente.peso_kg, pesoBase)
  const pct = Math.abs(diferencaPct * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })
  return `Seu peso está ${pct}% ${diferencaKg >= 0 ? "acima" : "abaixo"} da base do Plano atual.`
}

export function ProgressoTela({ hoje, planos, registros, pesos, pesoBase, onSalvarPeso }: ProgressoTelaProps) {
  const celular = useCelular()
  const compacto = useHeroCompacto(celular)
  const [periodo, setPeriodo] = useState<Periodo>(PERIODO_PADRAO)
  const [painelAberto, setPainelAberto] = useState(false)

  const intervalo = intervaloDoPeriodo(hoje, periodo)
  const peso = pesoDoPeriodo(pesos, intervalo)
  const seletor = <SeletorPeriodo valor={periodo} onChange={setPeriodo} />

  return (
    <div className={compacto ? "progresso-tela is-compacto" : "progresso-tela"}>
      <div className="progresso-tela__topo">
        <Hero
          estado="treino"
          compacto={compacto}
          eyebrow={formatarPeriodo(intervalo)}
          titulo="Progresso"
          subtitulo={subtituloDoPeso(peso, intervalo)}
          acao={
            <Link to="/perfil" className="progresso-tela__avatar" aria-label="Perfil">
              <Icone nome="perfil" tamanho={22} />
            </Link>
          }
          extra={celular ? undefined : seletor}
        />
      </div>

      <div className="progresso-tela__grade">
        {celular ? <div className="progresso-tela__area-seletor">{seletor}</div> : null}
        <div className="progresso-tela__area-peso">
          <CartaoPeso
            peso={peso}
            intervalo={intervalo}
            sugestao={textoSugestao(pesos, pesoBase)}
            onRegistrar={() => setPainelAberto(true)}
          />
        </div>
        <div className="progresso-tela__area-metricas">
          <Metricas intervalo={intervalo} hoje={hoje} registros={registros} planos={planos} />
        </div>
        <div className="progresso-tela__area-constancia">
          <Constancia hoje={hoje} registros={registros} planos={planos} />
        </div>
      </div>

      <PainelPeso
        aberto={painelAberto}
        hoje={hoje}
        pesos={pesos}
        onFechar={() => setPainelAberto(false)}
        onSalvar={onSalvarPeso}
      />
    </div>
  )
}
