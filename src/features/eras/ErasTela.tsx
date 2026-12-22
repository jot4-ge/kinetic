// Tela Eras — identidade v2 (fase 6b da remodelagem, ADR-0020/0022/0025).
//
// Celular: Hero compacto e fixo (Voltar; à direita, "2 planos"), o cartão
// "Sua jornada" (eras, período, dias registrados) e a linha do tempo, da era
// atual à primeira: cada era num cartão (número e objetivo, ATUAL, período e
// dias, meta e macros, "Ver no Diário", que abre o Diário filtrado pela era).
//
// PC: Hero cheio, com a trilha "Perfil › Eras" e as métricas da jornada no pé;
// à direita, "Sua jornada" e "Como funciona".
//
// O fim exibido de uma era encerrada é a véspera da era seguinte (o dado
// guarda o dia do arquivamento, que é também o início da seguinte; ADR-0025).

import { Link, useLocation, useNavigate } from "react-router-dom"
import { Cartao, Etiqueta, Hero, Icone, MarcoLinhaDoTempo, Metrica } from "@/ui"
import { OBJETIVO_LABEL, formatarDataSemAnoAtual } from "@/features/perfil/perfil-core"
import { diasDaEra, fimExibidoDaEra, type Era } from "@/features/historico/historico-core"
import { periodoDaEra } from "@/features/diario/diario-core"
import { useVoltar } from "@/features/shell/useVoltar"
import { useCelular } from "@/features/shell/useCelular"
import { Trilha } from "@/features/shell/Trilha"
import type { ISODate, Plano } from "@/types"

const milhar = (n: number) => n.toLocaleString("pt-BR")
const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`)
const planosTexto = (n: number) => (n === 1 ? "1 plano" : `${n} planos`)

interface Jornada {
  eras: number
  inicio: ISODate | null
  diasRegistrados: number
}

function MetricasJornada({ jornada, hoje, noHero }: { jornada: Jornada; hoje: ISODate; noHero?: boolean }) {
  const inicio = jornada.inicio ? formatarDataSemAnoAtual(jornada.inicio, hoje) : "—"
  if (noHero) {
    return (
      <div className="segundo-nivel__metricas-hero">
        <Metrica rotulo="Eras" valor={jornada.eras} />
        <Metrica rotulo="Período" valor={jornada.inicio ? `${inicio} – hoje` : "—"} />
        <Metrica rotulo="Dias registrados" valor={jornada.diasRegistrados} />
      </div>
    )
  }
  return (
    <Cartao como="section" titulo="Sua jornada" className="eras__jornada">
      <div className="eras__jornada-grade">
        <Metrica rotulo="Eras" valor={jornada.eras} nota={jornada.eras === 1 ? "plano" : "planos"} />
        <Metrica rotulo="Período" valor={inicio} nota="até hoje" />
        <Metrica rotulo="Dias" valor={jornada.diasRegistrados} nota="registrados" />
      </div>
    </Cartao>
  )
}

function CartaoDaEra({ era, planos, hoje, onVerNoDiario }: { era: Era; planos: readonly Plano[]; hoje: ISODate; onVerNoDiario: () => void }) {
  const { plano } = era
  const fim = fimExibidoDaEra(plano, planos)
  const idTitulo = `era-${era.numero}-titulo`
  const href = `/diario?era=${encodeURIComponent(plano.id)}`
  return (
    <Cartao como="article" variante={era.ativa ? "destaque" : "padrao"} className="eras__era">
      <div className="eras__era-cabeca">
        <h2 className="eras__era-titulo" id={idTitulo}>
          Era {era.numero} · {OBJETIVO_LABEL[plano.objetivo]}
        </h2>
        {era.ativa ? <Etiqueta tom="ouro">Atual</Etiqueta> : null}
      </div>
      <p className="eras__era-periodo">
        {periodoDaEra(plano.vigencia.inicio, fim, hoje)} · {dias(diasDaEra(plano, planos, hoje))}
      </p>
      <p className="eras__era-macros">
        <span>
          {milhar(plano.meta_calorica_diaria)} <span className="eras__unidade">kcal</span>
        </span>
        <span>
          P {plano.meta_proteina_diaria_g} · C {plano.meta_carboidrato_diaria_g} · G {plano.meta_gordura_diaria_g}
        </span>
      </p>
      <a
        href={href}
        className="eras__ver-diario"
        aria-describedby={idTitulo}
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
          e.preventDefault()
          onVerNoDiario()
        }}
      >
        <span>Ver no Diário</span>
        <Icone nome="seta" tamanho={18} />
      </a>
    </Cartao>
  )
}

export interface ErasTelaProps {
  hoje: ISODate
  planos: readonly Plano[]
  /** Recente primeiro (numerarEras). */
  eras: readonly Era[]
}

export function ErasTela({ hoje, planos, eras }: ErasTelaProps) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const celular = useCelular()
  const voltar = useVoltar()

  const jornada: Jornada = {
    eras: eras.length,
    inicio: eras.length > 0 ? eras[eras.length - 1].plano.vigencia.inicio : null,
    diasRegistrados: eras.reduce((s, e) => s + e.diasRegistrados, 0),
  }

  const verNoDiario = (plano: Plano) =>
    navigate(`/diario?era=${encodeURIComponent(plano.id)}`, {
      state: { origem: "/eras", retorno: { caminho: "/eras", state: state ?? null } },
    })

  return (
    <div className="segundo-nivel eras">
      <div className="segundo-nivel__topo">
        <Hero
          estado="treino"
          compacto={celular}
          eyebrow={celular ? planosTexto(eras.length) : <Trilha passos={[{ rotulo: "Perfil", para: "/perfil" }, { rotulo: "Eras" }]} />}
          titulo="Eras"
          subtitulo="Cada plano é uma era; o histórico nunca muda"
          acao={
            <Link to={voltar.para} state={voltar.state} className="hoje-tela__avatar" aria-label={voltar.rotulo}>
              <Icone nome="voltar" tamanho={22} />
            </Link>
          }
          extra={!celular && eras.length > 0 ? <MetricasJornada jornada={jornada} hoje={hoje} noHero /> : undefined}
        />
      </div>

      <div className="segundo-nivel__conteudo">
        <div className="segundo-nivel__coluna">
          {eras.length > 0 ? (
            <>
              <div className="segundo-nivel__so-celular">
                <MetricasJornada jornada={jornada} hoje={hoje} />
              </div>
              <h2 className="visualmente-oculto">Linha do tempo</h2>
              <ol className="eras__linha-do-tempo">
                {eras.map((era) => (
                  <MarcoLinhaDoTempo key={era.plano.id} atual={era.ativa}>
                    <CartaoDaEra era={era} planos={planos} hoje={hoje} onVerNoDiario={() => verNoDiario(era.plano)} />
                  </MarcoLinhaDoTempo>
                ))}
              </ol>
            </>
          ) : (
            <Cartao como="section" className="eras__vazio">
              <p className="segundo-nivel__sem-margem segundo-nivel__suave">
                Nenhuma era ainda. A primeira começa com o seu primeiro Plano.
              </p>
            </Cartao>
          )}
        </div>

        <div className="segundo-nivel__coluna segundo-nivel__so-pc">
          {eras.length > 0 ? <MetricasJornada jornada={jornada} hoje={hoje} /> : null}
          <Cartao como="section" titulo="Como funciona" className="eras__como">
            <p className="segundo-nivel__sem-margem segundo-nivel__suave">
              Cada vez que você gera um plano novo, o anterior vira uma era e fica guardado. Os registros de cada dia
              continuam ligados ao plano em que foram feitos.
            </p>
          </Cartao>
        </div>
      </div>
    </div>
  )
}
