// Shell da aplicação. A rota "/" decide o destino (RotaRaiz); as telas de
// produto ganham a navegação de primeiro nível (barra inferior no celular,
// lateral no PC — src/styles/shell.css).

import { Route, Routes, useLocation, useNavigate } from "react-router-dom"
import { BotaoIcone } from "@/components/BotaoIcone"
import { AtualizacaoPWA } from "@/components/AtualizacaoPWA"
import { OnboardingPage } from "@/features/onboarding/OnboardingPage"
import { RotaRaiz } from "@/features/onboarding/RotaRaiz"
import { HojePage } from "@/features/hoje/HojePage"
import { DiaPage } from "@/features/hoje/DiaPage"
import { PerfilPage } from "@/features/perfil/PerfilPage"
import { ErasPage } from "@/features/eras/ErasPage"
import { RedirecionarHistorico } from "@/features/eras/RedirecionarHistorico"
import { CalendarioPage } from "@/features/calendario/CalendarioPage"
import { SemanaPage } from "@/features/semana/SemanaPage"
import { ProgressoPage } from "@/features/progresso/ProgressoPage"
import { DiarioPage } from "@/features/diario/DiarioPage"

import { Navegacao } from "@/ui"
import { CartaoUsuario } from "@/components/CartaoUsuario"
import { DESTINOS, destinoDoEstado, origemDoEstado, rotuloDoVoltar, voltarDaRota } from "@/features/shell/navegacao-core"

function IconeVoltar() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}

function AcaoHeader() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const voltarPara = voltarDaRota(pathname, origemDoEstado(state))
  if (!voltarPara) return null
  return (
    <BotaoIcone rotulo={rotuloDoVoltar(voltarPara)} onClick={() => navigate(voltarPara)}>
      <IconeVoltar />
    </BotaoIcone>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const destino = destinoDoEstado(pathname, state)
  const ehHoje = pathname === "/hoje"
  const ehV2 =
    pathname === "/semana" ||
    pathname === "/progresso" ||
    pathname === "/perfil" ||
    pathname === "/diario" ||
    pathname === "/eras" ||
    pathname.startsWith("/dia/")
  const semCabecalhoAntigo = ehHoje || ehV2

  // A Hoje, a Semana, o Progresso, o Perfil, o Diário, as Eras e /dia/:data (v2) ocupam a largura toda: o
  // Hero vai de borda a borda e o cabeçalho antigo sai (o Hero traz wordmark e
  // Perfil ou Voltar). As demais telas seguem como estavam: cabeçalho antigo,
  // coluna estreita ou ampla (main + aside): /calendario e /historico abrem a
  // largura no desktop.
  const ampla = pathname === "/calendario" || pathname.startsWith("/historico")
  const classeShell = ehHoje
    ? "app-shell app-shell--hoje"
    : ehV2
      ? "app-shell app-shell--v2"
      : ampla
        ? "app-shell app-shell--ampla"
        : "app-shell"

  const irPara = (id: string) => {
    const alvo = DESTINOS.find((d) => d.id === id)
    if (alvo?.href) navigate(alvo.href)
  }

  return (
    <div className={destino ? "app-layout app-layout--com-nav" : "app-layout"}>
      {destino ? (
        <Navegacao
          modo="lateral"
          className="app-nav-lateral"
          ativo={destino}
          itens={DESTINOS}
          onSelect={irPara}
          rodape={<CartaoUsuario chave={pathname} />}
        />
      ) : null}
      <div className={classeShell}>
        {semCabecalhoAntigo ? null : (
          <>
            <div className="app-header-meandro" aria-hidden="true" />
            <header className="app-header">
              <span className="app-header__wordmark">KINETIC</span>
              <div className="app-header__acoes">
                <AcaoHeader />
              </div>
            </header>
          </>
        )}
        {children}
        <AtualizacaoPWA />
      </div>
      {destino ? (
        <Navegacao modo="barra" className="app-nav-barra" ativo={destino} itens={DESTINOS} onSelect={irPara} />
      ) : null}
    </div>
  )
}

function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<RotaRaiz />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/hoje" element={<HojePage />} />
        <Route path="/semana" element={<SemanaPage />} />
        <Route path="/calendario" element={<CalendarioPage />} />
        <Route path="/dia/:data" element={<DiaPage />} />
        <Route path="/perfil" element={<PerfilPage />} />
        <Route path="/diario" element={<DiarioPage />} />
        <Route path="/eras" element={<ErasPage />} />
        {/* A antiga Histórico (fase 6b, ADR-0025): Eras e o Diário filtrado. */}
        <Route path="/historico" element={<RedirecionarHistorico />} />
        <Route path="/historico/:planoId" element={<RedirecionarHistorico />} />
        <Route path="/progresso" element={<ProgressoPage />} />
      </Routes>
    </Shell>
  )
}

export default App
