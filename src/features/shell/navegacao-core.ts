// Navegação do shell — núcleo puro (rota → destino ativo, rota → retorno).

import type { ItemNavegacao } from "@/ui"

// ─── Navegação de primeiro nível (ADR-0020; fase 3 da remodelagem) ──────────
// Quatro destinos: Hoje, Semana, Progresso e Perfil. "Semana" ainda é a rota
// /calendario (o conteúdo migra na fase da Semana). O Diário/Histórico é segundo
// nível do Perfil: sem destino próprio, com Perfil ativo em /historico*.
export const DESTINOS: ItemNavegacao[] = [
  { id: "hoje", rotulo: "Hoje", icone: "hoje", href: "/hoje" },
  { id: "semana", rotulo: "Semana", icone: "calendario", href: "/calendario" },
  { id: "progresso", rotulo: "Progresso", icone: "progresso", href: "/progresso" },
  { id: "perfil", rotulo: "Perfil", icone: "perfil", href: "/perfil" },
]

// Destino ativo da rota; null nas telas "pré-app" (raiz, onboarding), que não
// têm navegação.
export function destinoDaRota(pathname: string): string | null {
  if (pathname === "/hoje") return "hoje"
  if (pathname === "/calendario" || pathname.startsWith("/dia/")) return "semana"
  if (pathname === "/progresso") return "progresso"
  if (pathname === "/perfil" || pathname === "/historico" || pathname.startsWith("/historico/")) return "perfil"
  return null
}

// Retorno do cabeçalho antigo: só no segundo nível, um salto por vez (master →
// detail). Os destinos de primeiro nível não têm "Voltar": a navegação cobre.
//   /historico         → /perfil   (entrada mora no card de Plano do Perfil)
//   /historico/:plano  → /historico
//   /dia/:data         → /calendario
export function voltarDaRota(pathname: string): string | null {
  if (pathname === "/historico") return "/perfil"
  if (pathname.startsWith("/historico/")) return "/historico"
  if (pathname.startsWith("/dia/")) return "/calendario"
  return null
}

