// Tela Perfil — identidade v2 (fase 6a da remodelagem, ADR-0020/0022).
//
// Celular, de cima para baixo: Hero (compacto ao rolar, sem avatar: o Perfil é
// destino da navegação), identidade (Medalha, nome, jornada, métricas), Plano
// atual (era, macros, convite para um Plano novo, "Gerar novo plano"), Rotina de
// treino (dias tocáveis abrem o horário do dia), Sua rotina (só para quem tem
// Rotina informada, ADR-0032), Aparência (Sistema, Claro, Escuro), lista de segundo nível (Diário, Eras, Calendário) e rodapé. PC: as métricas
// sobem para o Hero e o conteúdo vai para duas colunas.
//
// Sem Plano ativo: um cartão com a Medalha e "Criar plano" no lugar da
// identidade, do Plano e da Rotina; Aparência, lista e rodapé continuam.
//
// Divergências declaradas em relação às imagens de referência (Perfil-3/4/5,
// Perfil-pc3): sem avatar no Hero do celular; sem o "Editar" único da Rotina
// (cada dia de treino é tocável, com a dica "Toque num dia para editar"); sem
// texto da sugestão igual ao do Progresso. A linha do Diário entrou na fase 6b
// (ícone "check": o DS não tem o ícone de documento da imagem).
//
// Lógica pura em perfil-core.ts e progresso-peso-core.ts; aqui só composição.

import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Botao, Cartao, DiasSemana, Escolha, Etiqueta, Frontao, Hero, LinhaNavegacao, Medalha, Metrica } from "@/ui"
import { useTheme, type PreferenciaTema } from "@/hooks/useTheme"
import { PainelHorarioTreino } from "@/features/semana/PainelHorarioTreino"
import { textoSugestaoNovoPlano } from "@/features/progresso/progresso-peso-core"
import { formatarPeso } from "@/features/progresso/progresso-core"
import { numerarEras, ordenarPlanosRecentesPrimeiro, formatarDataCurta } from "@/features/historico/historico-core"
import { VERSAO_APP } from "@/utils/versao"
import { SeusDados } from "@/features/backup/SeusDados"
import { compararRotinas } from "@/dominio/rotina-informada"
import { PainelOferta } from "@/features/rotina-informada/PainelOferta"
import { PainelRotina } from "@/features/rotina-informada/PainelRotina"
import { ResumoDaRotina } from "@/features/rotina-informada/ResumoDaRotina"
import { conferirPeriodo, textoDaDiferenca, type ProblemaDoPeriodo } from "@/features/rotina-informada/rotina-informada-core"
import type { DiaDaSemana, ISODate, Plano, PlanoAtivo, RegistroDePeso, RotinaDesejada, RotinaDeTreino, Usuario } from "@/types"
import {
  DIA_LETRA,
  DIA_NOME,
  OBJETIVO_LABEL,
  ORDEM_DIAS,
  diasDeTreinoDoPlano,
  diasDeUso,
  formatarDataSemAnoAtual,
  formatarDias,
  inicioDaJornada,
  resumoDaRotina,
} from "./perfil-core"

const REPOSITORIO = "https://github.com/jot4-ge/kinetic"
const REPOSITORIO_TEXTO = "github.com/jot4-ge/kinetic"

const OPCOES_TEMA = [
  { valor: "sistema", rotulo: "Sistema" },
  { valor: "light", rotulo: "Claro" },
  { valor: "dark", rotulo: "Escuro" },
] as const

// ─── Celular e rolagem (mesmo critério da Hoje e do Progresso) ──────────────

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
  return celular && compacto
}

const milhar = (n: number) => n.toLocaleString("pt-BR")

// ─── Peças ──────────────────────────────────────────────────────────────────

function MedalhaPerfil() {
  // Decorativa: o nome ao lado já diz quem é. O rótulo da Medalha some.
  return (
    <div className="perfil-tela__medalha" aria-hidden="true">
      <Medalha glifo="coluna" rotulo="" tamanho={70} />
    </div>
  )
}

function Identidade({
  usuario,
  plano,
  inicio,
  hoje,
  pesoRecente,
}: {
  usuario: Usuario
  plano: PlanoAtivo
  inicio: ISODate
  hoje: ISODate
  pesoRecente: RegistroDePeso | null
}) {
  return (
    <Cartao como="section" variante="destaque" className="perfil-tela__identidade">
      <div className="perfil-tela__identidade-topo">
        <MedalhaPerfil />
        <div className="perfil-tela__identidade-texto">
          <h2 className="perfil-tela__nome">{usuario.nome}</h2>
          <p className="perfil-tela__linha-suave">
            {OBJETIVO_LABEL[plano.objetivo]} · desde {formatarDataCurta(inicio)}
          </p>
          <p className="perfil-tela__uso">{formatarDias(diasDeUso(inicio, hoje))} de uso</p>
        </div>
      </div>
      {/* No PC as métricas estão no Hero; aqui só no celular. */}
      <div className="perfil-tela__metricas perfil-tela__so-celular">
        <Metrica rotulo="Meta" valor={milhar(plano.meta_calorica_diaria)} nota="kcal por dia" />
        <Metrica
          rotulo="Peso"
          valor={formatarPeso(pesoRecente ? pesoRecente.peso_kg : usuario.peso_kg)}
          nota={pesoRecente ? `início ${formatarPeso(usuario.peso_kg)} kg` : "kg"}
        />
        <Metrica rotulo="Altura" valor={usuario.altura_cm} nota="cm" />
      </div>
    </Cartao>
  )
}

function MetricasHero({ usuario, plano, pesoRecente }: { usuario: Usuario; plano: PlanoAtivo; pesoRecente: RegistroDePeso | null }) {
  return (
    <div className="perfil-tela__metricas-hero">
      <Metrica rotulo="Meta" valor={milhar(plano.meta_calorica_diaria)} unidade="kcal" />
      <Metrica rotulo="Peso" valor={formatarPeso(pesoRecente ? pesoRecente.peso_kg : usuario.peso_kg)} unidade="kg" />
      <Metrica rotulo="Altura" valor={usuario.altura_cm} unidade="cm" />
    </div>
  )
}

function PlanoAtual({
  plano,
  numeroEra,
  hoje,
  sugestao,
  onGerar,
}: {
  plano: PlanoAtivo
  numeroEra: number | null
  hoje: ISODate
  sugestao: string | null
  onGerar: () => void
}) {
  return (
    <Cartao como="section" className="perfil-tela__plano">
      <div className="perfil-tela__linha">
        <Frontao nivel="secao" como="h2">
          <span id="perfil-plano-titulo">Plano atual</span>
        </Frontao>
        {numeroEra !== null ? <Etiqueta tom="neutra">Era {numeroEra}</Etiqueta> : null}
      </div>
      <div className="perfil-tela__linha">
        <p className="perfil-tela__sem-margem">
          <span className="perfil-tela__objetivo">{OBJETIVO_LABEL[plano.objetivo]}</span>
          <span className="perfil-tela__suave"> · desde {formatarDataSemAnoAtual(plano.vigencia.inicio, hoje)}</span>
        </p>
        <span className="ui-dado perfil-tela__suave">{formatarDias(diasDeUso(plano.vigencia.inicio, hoje))}</span>
      </div>
      <ul className="perfil-tela__macros">
        <li className="perfil-tela__macro">
          <Metrica rotulo="Prot." valor={plano.meta_proteina_diaria_g} unidade="g" />
        </li>
        <li className="perfil-tela__macro">
          <Metrica rotulo="Carb." valor={plano.meta_carboidrato_diaria_g} unidade="g" />
        </li>
        <li className="perfil-tela__macro">
          <Metrica rotulo="Gord." valor={plano.meta_gordura_diaria_g} unidade="g" />
        </li>
      </ul>
      {sugestao ? (
        <p className="perfil-tela__sugestao">
          <span className="perfil-tela__sugestao-icone" aria-hidden="true">
            !
          </span>
          <span>{sugestao}</span>
        </p>
      ) : null}
      <Botao variante="secundario" grande onClick={onGerar}>
        Gerar novo plano
      </Botao>
    </Cartao>
  )
}

function Rotina({
  plano,
  rotina,
  onEditar,
}: {
  plano: PlanoAtivo
  rotina: RotinaDeTreino | undefined
  onEditar: (dia: DiaDaSemana) => void
}) {
  const diasDeTreino = diasDeTreinoDoPlano(plano.sessoes_treino)
  const linhas = resumoDaRotina(diasDeTreino, rotina)
  const chips = ORDEM_DIAS.map((dia) => ({
    id: dia,
    letra: DIA_LETRA[dia],
    nome: DIA_NOME[dia],
    destacado: diasDeTreino.includes(dia),
  }))
  return (
    <Cartao como="section" className="perfil-tela__rotina">
      <Frontao nivel="secao" como="h2">
        <span id="perfil-rotina-titulo">Rotina de treino</span>
      </Frontao>
      <DiasSemana
        rotulo="Dias da semana"
        dias={chips}
        rotuloDestaque="dia de treino"
        rotuloAcao="editar horário"
        onSelect={(id) => onEditar(id as DiaDaSemana)}
      />
      {diasDeTreino.length === 0 ? (
        <p className="ui-dado perfil-tela__resumo">Seu Plano não tem dias de treino.</p>
      ) : (
        <div className="perfil-tela__resumo-linhas">
          {linhas.map((linha) => (
            <p key={linha} className="ui-dado perfil-tela__resumo">
              {linha}
            </p>
          ))}
        </div>
      )}
      {diasDeTreino.length > 0 ? <p className="perfil-tela__dica">Toque num dia para editar</p> : null}
    </Cartao>
  )
}

function SuaRotina({ rotina, onEditar }: { rotina: RotinaDesejada; onEditar: () => void }) {
  return (
    <Cartao como="section" className="perfil-tela__sua-rotina">
      <Frontao nivel="secao" como="h2">
        <span id="perfil-sua-rotina-titulo">Sua rotina</span>
      </Frontao>
      <ResumoDaRotina rotina={rotina} />
      <Botao variante="secundario" grande onClick={onEditar}>
        Editar rotina
      </Botao>
    </Cartao>
  )
}

function Aparencia() {
  const { preferencia, setPreferencia } = useTheme()
  return (
    <Cartao como="section" className="perfil-tela__aparencia">
      <Frontao nivel="secao" como="h2">
        <span id="perfil-aparencia-titulo">Aparência</span>
      </Frontao>
      <Escolha<PreferenciaTema>
        rotulo="Tema do app"
        opcoes={OPCOES_TEMA}
        valor={preferencia}
        onChange={setPreferencia}
        colunas={3}
        variante="segmentada"
      />
    </Cartao>
  )
}

function SegundoNivel({ planos, inicio, hoje }: { planos: readonly Plano[]; inicio: ISODate | null; hoje: ISODate }) {
  const navigate = useNavigate()
  const apoioEras =
    planos.length === 0 || inicio === null
      ? "Nenhum plano ainda"
      : `${planos.length} ${planos.length === 1 ? "plano" : "planos"} · desde ${formatarDataSemAnoAtual(inicio, hoje)}`
  return (
    <Cartao como="section" className="perfil-tela__lista">
      <h2 className="visualmente-oculto">Mais</h2>
      <ul className="perfil-tela__lista-itens">
        <li>
          <LinhaNavegacao
            href="/diario"
            titulo="Diário"
            apoio="Dia a dia, com atividades e peso"
            icone="check"
            onSelect={() => navigate("/diario", { state: { origem: "/perfil" } })}
          />
        </li>
        <li>
          <LinhaNavegacao
            href="/eras"
            titulo="Eras"
            apoio={apoioEras}
            icone="lista"
            onSelect={() => navigate("/eras", { state: { origem: "/perfil" } })}
          />
        </li>
        <li>
          <LinhaNavegacao
            href="/calendario"
            titulo="Calendário"
            apoio="Visão do mês"
            icone="calendario"
            onSelect={() => navigate("/calendario", { state: { origem: "/perfil" } })}
          />
        </li>
      </ul>
    </Cartao>
  )
}

function Rodape() {
  return (
    <footer className="perfil-tela__rodape">
      <p className="perfil-tela__sem-margem">Seus dados ficam só neste aparelho.</p>
      <p className="perfil-tela__sem-margem">
        Kinetic {VERSAO_APP} ·{" "}
        <a href={REPOSITORIO} target="_blank" rel="noopener noreferrer" className="perfil-tela__link">
          {REPOSITORIO_TEXTO}
          <span className="visualmente-oculto"> (abre em nova aba)</span>
        </a>
      </p>
    </footer>
  )
}

function SemPlano({ onCriar }: { onCriar: () => void }) {
  return (
    <Cartao como="section" variante="destaque" className="perfil-tela__sem-plano">
      <MedalhaPerfil />
      <Frontao nivel="secao" como="h2">
        <span id="perfil-sem-plano-titulo">Nenhum plano ativo</span>
      </Frontao>
      <p className="perfil-tela__sem-margem perfil-tela__suave perfil-tela__centro">
        O Kinetic calcula meta e macros a partir dos seus dados. Leva poucos minutos.
      </p>
      <Botao grande onClick={onCriar}>
        Criar plano
      </Botao>
    </Cartao>
  )
}

// ─── Tela ───────────────────────────────────────────────────────────────────

export interface PerfilTelaProps {
  hoje: ISODate
  usuario: Usuario
  plano: PlanoAtivo | null
  planos: readonly Plano[]
  pesoRecente: RegistroDePeso | null
  onSalvarRotina: (rotina: RotinaDeTreino) => Promise<void>
  onSalvarRotinaDesejada: (rotina: RotinaDesejada) => Promise<void>
  /** Depois de importar um backup: o dono relê os dados. */
  onImportado: () => void
}

export function PerfilTela({
  hoje, usuario, plano, planos, pesoRecente, onSalvarRotina, onSalvarRotinaDesejada, onImportado,
}: PerfilTelaProps) {
  const navigate = useNavigate()
  const celular = useCelular()
  const compacto = useHeroCompacto(celular)
  const [diaHorario, setDiaHorario] = useState<DiaDaSemana | null>(null)
  const [editandoRotina, setEditandoRotina] = useState(false)
  const [ofertaAberta, setOfertaAberta] = useState(false)
  const [problema, setProblema] = useState<ProblemaDoPeriodo | null>(null)
  const rotinaDesejada = usuario.rotina_informada
  // Calculada, nunca gravada: some quando a pessoa desfaz a mudança.
  const diferenca = plano ? textoDaDiferenca(compararRotinas(rotinaDesejada, plano.rotina_informada)) : null

  const inicio = inicioDaJornada(planos)
  const numeroEra = plano
    ? (numerarEras(ordenarPlanosRecentesPrimeiro(planos), () => 0).find((e) => e.plano.id === plano.id)?.numero ?? null)
    : null
  // Um convite só, com o que houver: peso longe da base e rotina diferente da do Plano.
  const peso = plano ? textoSugestaoNovoPlano(pesoRecente ? [pesoRecente] : [], usuario.peso_kg) : null
  const convite = [peso, diferenca].filter(Boolean).join(" ") || null
  // Um Plano arquivado também guarda as restrições de quando foi gerado.
  const comRotina = [usuario, ...planos].some((dono) => dono.rotina_informada)
  const irParaOnboarding = () => navigate("/onboarding")
  // O Motor recusa treino fora do período acordado: a tela diz antes o que ajustar.
  const gerarNovoPlano = () => {
    const achado = rotinaDesejada ? conferirPeriodo(rotinaDesejada, usuario.rotina_treino) : null
    if (!achado) return irParaOnboarding()
    setProblema(achado)
    setOfertaAberta(true)
  }
  const fecharOferta = () => {
    setOfertaAberta(false)
    setProblema(null)
  }

  // Eyebrow: a jornada ("desde 2 mar 2026"; no PC, com os dias de uso).
  // Compacto, no celular, o nome no lugar. Sem Plano: vazio.
  let eyebrow: string | undefined
  if (compacto) eyebrow = usuario.nome
  else if (plano && inicio) {
    const desde = `desde ${formatarDataCurta(inicio)}`
    eyebrow = celular ? desde : `${desde} · ${formatarDias(diasDeUso(inicio, hoje))}`
  }
  const subtitulo = plano ? `${usuario.nome} · ${OBJETIVO_LABEL[plano.objetivo]}` : usuario.nome

  return (
    <div className={compacto ? "perfil-tela is-compacto" : "perfil-tela"}>
      <div className="perfil-tela__topo">
        <Hero
          estado="treino"
          compacto={compacto}
          eyebrow={eyebrow}
          titulo="Perfil"
          subtitulo={subtitulo}
          // Sem avatar: o Perfil é destino da navegação (levaria à própria tela).
          acao={false}
          extra={!celular && plano ? <MetricasHero usuario={usuario} plano={plano} pesoRecente={pesoRecente} /> : undefined}
        />
      </div>

      <div className="perfil-tela__grade">
        <div className="perfil-tela__coluna">
          {plano && inicio ? (
            <>
              <Identidade usuario={usuario} plano={plano} inicio={inicio} hoje={hoje} pesoRecente={pesoRecente} />
              <PlanoAtual plano={plano} numeroEra={numeroEra} hoje={hoje} sugestao={convite} onGerar={gerarNovoPlano} />
              <Rotina plano={plano} rotina={usuario.rotina_treino} onEditar={setDiaHorario} />
              {rotinaDesejada ? <SuaRotina rotina={rotinaDesejada} onEditar={() => setEditandoRotina(true)} /> : null}
            </>
          ) : (
            <SemPlano onCriar={irParaOnboarding} />
          )}
        </div>
        <div className="perfil-tela__coluna">
          <Aparencia />
          <SeusDados comRotina={comRotina} onImportado={onImportado} />
          <SegundoNivel planos={planos} inicio={inicio} hoje={hoje} />
          <Rodape />
        </div>
      </div>

      {rotinaDesejada ? (
        <>
          <PainelRotina
            aberto={editandoRotina}
            rotina={rotinaDesejada}
            onFechar={() => setEditandoRotina(false)}
            onSalvar={async (rotina) => {
              // Grava antes de perguntar: a mudança vale mesmo sem Plano novo.
              await onSalvarRotinaDesejada(rotina)
              setEditandoRotina(false)
              if (plano && compararRotinas(rotina, plano.rotina_informada).length > 0) setOfertaAberta(true)
            }}
          />
          <PainelOferta
            aberto={ofertaAberta}
            texto={diferenca ?? ""}
            problema={problema}
            onFechar={fecharOferta}
            onGerar={gerarNovoPlano}
            onAjustarTreino={(dia) => {
              fecharOferta()
              setDiaHorario(dia)
            }}
          />
        </>
      ) : null}
      {/* Por último: também abre a partir da oferta, e um painel fecha antes de o
          seguinte abrir. */}
      <PainelHorarioTreino
        dia={diaHorario}
        rotina={usuario.rotina_treino}
        onFechar={() => setDiaHorario(null)}
        onSalvar={onSalvarRotina}
      />
    </div>
  )
}
