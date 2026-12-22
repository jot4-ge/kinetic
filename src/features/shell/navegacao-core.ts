// Navegação do shell — núcleo puro (rota → destino ativo, rota → retorno).

import type { ItemNavegacao } from "@/ui"

// ─── Navegação de primeiro nível (ADR-0020; fase 3 da remodelagem) ──────────
// Quatro destinos: Hoje, Semana, Progresso e Perfil. "Semana" é /semana (fase
// 4); o calendário mensal (/calendario, "Ver mês") e /dia/:data são segundo
// nível dela. O Diário/Histórico é segundo nível do Perfil: sem destino
// próprio, com Perfil ativo em /historico*.
export const DESTINOS: ItemNavegacao[] = [
  { id: "hoje", rotulo: "Hoje", icone: "hoje", href: "/hoje" },
  { id: "semana", rotulo: "Semana", icone: "calendario", href: "/semana" },
  { id: "progresso", rotulo: "Progresso", icone: "progresso", href: "/progresso" },
  { id: "perfil", rotulo: "Perfil", icone: "perfil", href: "/perfil" },
]

// Destino ativo da rota; null nas telas "pré-app" (raiz, onboarding), que não
// têm navegação.
export function destinoDaRota(pathname: string): string | null {
  if (pathname === "/hoje") return "hoje"
  if (pathname === "/semana" || pathname === "/calendario" || pathname.startsWith("/dia/")) return "semana"
  if (pathname === "/progresso") return "progresso"
  if (pathname === "/perfil" || pathname === "/historico" || pathname.startsWith("/historico/")) return "perfil"
  return null
}

// Origem de um segundo nível com mais de uma entrada (fase 5): /calendario e
// /dia/:data abrem da Semana ("Ver mês", lista do dia) e do Progresso
// (Constância, "Abrir calendário"). Quem abre passa { origem } no state da
// navegação; sem state válido, vale a Semana, como antes.
export const ORIGENS = ["/semana", "/progresso"] as const
export type Origem = (typeof ORIGENS)[number]

export function origemDoEstado(state: unknown): Origem | null {
  if (typeof state !== "object" || state === null || !("origem" in state)) return null
  const origem = (state as { origem: unknown }).origem
  return ORIGENS.find((o) => o === origem) ?? null
}

// Retorno: só no segundo nível, um salto por vez (master → detail). Os
// destinos de primeiro nível não têm "Voltar": a navegação cobre.
//   /historico         → /perfil   (entrada mora no card de Plano do Perfil)
//   /historico/:plano  → /historico
//   /calendario        → origem    (padrão /semana, onde mora "Ver mês")
//   /dia/:data         → origem    (padrão /semana)
export function voltarDaRota(pathname: string, origem: Origem | null = null): string | null {
  if (pathname === "/historico") return "/perfil"
  if (pathname.startsWith("/historico/")) return "/historico"
  if (pathname === "/calendario") return origem ?? "/semana"
  if (pathname.startsWith("/dia/")) return origem ?? "/semana"
  return null
}

const NOME_DO_RETORNO: Record<string, string> = {
  "/semana": "Voltar para a Semana",
  "/progresso": "Voltar para o Progresso",
}

export function rotuloDoVoltar(destino: string): string {
  return NOME_DO_RETORNO[destino] ?? "Voltar"
}

