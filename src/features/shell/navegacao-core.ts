// Navegação do shell — núcleo puro (rota → destino ativo, rota → retorno).

import type { ItemNavegacao } from "@/ui"

// ─── Navegação de primeiro nível (ADR-0020; fase 3 da remodelagem) ──────────
// Quatro destinos: Hoje, Semana, Progresso e Perfil. "Semana" é /semana (fase
// 4); o calendário mensal (/calendario) e /dia/:data são segundo nível de quem
// os abriu. Diário (/diario) e Eras (/eras) são segundo nível do Perfil (fase
// 6b, ADR-0025); /historico e /historico/:planoId redirecionam para elas.
export const DESTINOS: ItemNavegacao[] = [
  { id: "hoje", rotulo: "Hoje", icone: "hoje", href: "/hoje" },
  { id: "semana", rotulo: "Semana", icone: "calendario", href: "/semana" },
  { id: "progresso", rotulo: "Progresso", icone: "progresso", href: "/progresso" },
  { id: "perfil", rotulo: "Perfil", icone: "perfil", href: "/perfil" },
]

// Destino ativo da rota; null nas telas "pré-app" (raiz, onboarding), que não
// têm navegação. /calendario e /dia/:data destacam quem os abriu (a origem do
// state da navegação); sem origem, a Semana. Use destinoDoEstado quando tiver
// o state inteiro: ele resolve a origem "/calendario" (o dia aberto pelo
// Calendário acende o destino de quem abriu o Calendário).
export function destinoDaRota(pathname: string, origem: Origem | null = null): string | null {
  if (pathname === "/hoje") return "hoje"
  if (pathname === "/semana") return "semana"
  if (pathname === "/calendario" || pathname.startsWith("/dia/")) return DESTINO_DA_ORIGEM[origem ?? "/semana"]
  if (pathname === "/progresso") return "progresso"
  if (pathname === "/perfil" || pathname === "/diario" || pathname === "/eras") return "perfil"
  if (pathname === "/historico" || pathname.startsWith("/historico/")) return "perfil"
  return null
}

export function destinoDoEstado(pathname: string, state: unknown): string | null {
  const origem = origemDoEstado(state)
  if (origem === "/calendario" && (pathname === "/calendario" || pathname.startsWith("/dia/"))) {
    // A origem do Calendário está no state que ele guardou no retorno.
    const retorno = retornoDoEstado(state)
    return destinoDaRota("/calendario", retorno ? origemDoEstado(retorno.state) : null)
  }
  return destinoDaRota(pathname, origem)
}

// Origem de um segundo nível com mais de uma entrada: quem abre passa
// { origem } no state da navegação; sem state válido, vale o padrão.
//   /calendario, /dia/:data ← Semana, Progresso, Perfil, Diário (e o dia ←
//                             Calendário)
//   /diario                 ← Perfil, Eras
//   /eras                   ← Perfil, Diário
export const ORIGENS = ["/semana", "/progresso", "/perfil", "/diario", "/eras", "/calendario"] as const
export type Origem = (typeof ORIGENS)[number]

const DESTINO_DA_ORIGEM: Record<Origem, string> = {
  "/semana": "semana",
  "/progresso": "progresso",
  "/perfil": "perfil",
  "/diario": "perfil",
  "/eras": "perfil",
  // Sem saber quem abriu o Calendário (destinoDoEstado resolve), a Semana.
  "/calendario": "semana",
}

export function origemDoEstado(state: unknown): Origem | null {
  if (typeof state !== "object" || state === null || !("origem" in state)) return null
  const origem = (state as { origem: unknown }).origem
  return ORIGENS.find((o) => o === origem) ?? null
}

// ─── Retorno (fase 6b) ──────────────────────────────────────────────────────
// Além da origem, quem abre pode passar `retorno`: o caminho exato para onde o
// Voltar leva (com a busca, ex. "/diario?era=…") e o state de quem abriu (para
// a cadeia Eras → Diário da era → dia → Diário → Eras, e para o Diário voltar
// ao mesmo dia). Só vale um caminho interno de uma lista conhecida de rotas,
// sem URL absoluta e sem "//", cuja rota é a própria origem; qualquer outra
// coisa é ignorada e vale o padrão.

export interface Retorno {
  /** Caminho interno com busca opcional: "/diario?era=fixture-plano-1". */
  readonly caminho: string
  readonly state: unknown
}

const ROTAS_DE_RETORNO: readonly RegExp[] = [
  /^\/diario$/, /^\/eras$/, /^\/calendario$/, /^\/dia\/\d{4}-\d{2}-\d{2}$/,
  /^\/perfil$/, /^\/semana$/, /^\/progresso$/, /^\/hoje$/,
]
const BUSCA_SEGURA = /^(\?[A-Za-z0-9_=&-]*)?$/

/** O caminho, se for interno e de uma rota conhecida; senão null. */
export function caminhoDeRetornoValido(caminho: unknown): string | null {
  if (typeof caminho !== "string" || caminho.length > 200) return null
  if (!caminho.startsWith("/") || caminho.startsWith("//") || caminho.includes("//")) return null
  if (caminho.includes("\\") || caminho.includes(":") || caminho.includes("#")) return null
  const i = caminho.indexOf("?")
  const rota = i === -1 ? caminho : caminho.slice(0, i)
  const busca = i === -1 ? "" : caminho.slice(i)
  if (!ROTAS_DE_RETORNO.some((r) => r.test(rota)) || !BUSCA_SEGURA.test(busca)) return null
  return caminho
}

export function rotaDoCaminho(caminho: string): string {
  const i = caminho.indexOf("?")
  return i === -1 ? caminho : caminho.slice(0, i)
}

export function retornoDoEstado(state: unknown): Retorno | null {
  if (typeof state !== "object" || state === null || !("retorno" in state)) return null
  const retorno = (state as { retorno: unknown }).retorno
  if (typeof retorno !== "object" || retorno === null) return null
  const caminho = caminhoDeRetornoValido((retorno as { caminho?: unknown }).caminho)
  if (caminho === null) return null
  const origem = origemDoEstado(state)
  // O retorno tem de levar à própria origem (evita um state incoerente
  // mandando o Voltar para outra tela).
  if (origem === null || rotaDoCaminho(caminho) !== origem) return null
  return { caminho, state: (retorno as { state?: unknown }).state ?? null }
}

// Retorno padrão: só no segundo nível, um salto por vez (master → detail). Os
// destinos de primeiro nível não têm "Voltar": a navegação cobre.
//   /diario            → origem (Eras) ou /perfil
//   /eras              → origem (Diário) ou /perfil
//   /historico*        → /perfil   (redirecionam; ficam por segurança)
//   /calendario        → origem    (padrão /semana, onde mora "Ver mês")
//   /dia/:data         → origem    (padrão /semana)
export function voltarDaRota(pathname: string, origem: Origem | null = null): string | null {
  if (pathname === "/diario") return origem === "/eras" ? "/eras" : "/perfil"
  if (pathname === "/eras") return origem === "/diario" ? "/diario" : "/perfil"
  if (pathname === "/historico" || pathname.startsWith("/historico/")) return "/perfil"
  if (pathname === "/calendario") return origem === "/calendario" ? "/semana" : (origem ?? "/semana")
  if (pathname.startsWith("/dia/")) return origem ?? "/semana"
  return null
}

/** Para onde o Voltar leva, com o state a restaurar (do retorno, se válido). */
export function voltarDoEstado(pathname: string, state: unknown): { para: string; state: unknown } | null {
  const padrao = voltarDaRota(pathname, origemDoEstado(state))
  if (padrao === null) return null
  const retorno = retornoDoEstado(state)
  if (retorno && rotaDoCaminho(retorno.caminho) === rotaDoCaminho(padrao)) {
    return { para: retorno.caminho, state: retorno.state }
  }
  return { para: padrao, state: null }
}

const NOME_DO_RETORNO: Record<string, string> = {
  "/semana": "Voltar para a Semana",
  "/progresso": "Voltar para o Progresso",
  "/perfil": "Voltar para o Perfil",
  "/diario": "Voltar para o Diário",
  "/eras": "Voltar para as Eras",
  "/calendario": "Voltar para o Calendário",
}

export function rotuloDoVoltar(destino: string): string {
  return NOME_DO_RETORNO[rotaDoCaminho(destino)] ?? "Voltar"
}
