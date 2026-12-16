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

// Retorno do cabeçalho antigo: só no segundo nível, um salto por vez (master →
// detail). Os destinos de primeiro nível não têm "Voltar": a navegação cobre.
//   /historico         → /perfil   (entrada mora no card de Plano do Perfil)
//   /historico/:plano  → /historico
//   /calendario        → /semana   ("Ver mês" mora na Semana)
//   /dia/:data         → /semana
export function voltarDaRota(pathname: string): string | null {
  if (pathname === "/historico") return "/perfil"
  if (pathname.startsWith("/historico/")) return "/historico"
  if (pathname === "/calendario") return "/semana"
  if (pathname.startsWith("/dia/")) return "/semana"
  return null
}

