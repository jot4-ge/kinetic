// Capturas do primeiro uso por passos (ADR-0033), nos dois temas e nos dois tamanhos.
// Harness em memória, sem banco; pessoa fictícia ("Atleta"); quarta 29/07/2026, 15h.

import { test, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"
import { abrirOnboarding, continuar, escolher, irAte, responderDias, responderObjetivo, responderVoce } from "./util/onboarding"

const SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"]

const CENARIOS: Record<string, (page: Page) => Promise<void>> = {
  "passo-2-vazio": async () => {},
  "passo-2-preenchido": (p) => responderVoce(p),
  "passo-2-erros": (p) => continuar(p),
  "passo-2-menor-de-14": async (p) => { await responderVoce(p, { idade: "13" }); await continuar(p) },
  "passo-3-preenchido": async (p) => { await irAte(p, "objetivo"); await responderObjetivo(p) },
  "passo-3-erros": async (p) => { await irAte(p, "objetivo"); await continuar(p) },
  "passo-3-menor-em-cutting": async (p) => { await irAte(p, "objetivo", { idade: "16" }); await responderObjetivo(p, { objetivo: "Cutting" }) },
  "passo-4-preenchido": async (p) => { await irAte(p, "dias"); await responderDias(p) },
  "passo-4-erro": async (p) => { await irAte(p, "dias"); await continuar(p) },
  "passo-4-zero-dias": async (p) => { await irAte(p, "dias"); await responderDias(p, { dias: [] }) },
  "passo-4-sete-dias": async (p) => { await irAte(p, "dias"); await responderDias(p, { dias: SEMANA }) },
  "passo-5-preenchido": async (p) => { await irAte(p, "treino"); await escolher(p, "Experiência", "Intermediário") },
  "passo-5-erro": async (p) => { await irAte(p, "treino"); await continuar(p) },
  "passo-5-menor-avancado": async (p) => { await irAte(p, "treino", { idade: "16" }); await escolher(p, "Experiência", "Avançado") },
  "passo-6-padrao": (p) => irAte(p, "horarios"),
  "passo-6-varia-por-dia": async (p) => {
    await irAte(p, "horarios")
    await p.getByLabel("Todos os dias de treino").fill("18:30")
    await escolher(p, "Horário por dia", "Varia por dia")
    await p.getByLabel("Sexta-feira").fill("07:30")
  },
  "passo-6-menos-de-12-horas": async (p) => { await irAte(p, "horarios"); await p.getByLabel("Dormir").fill("18:00"); await continuar(p) },
  "passo-6-treino-fora-do-periodo": async (p) => { await irAte(p, "horarios"); await p.getByLabel("Todos os dias de treino").fill("03:00"); await continuar(p) },
  "passo-6-zero-dias": (p) => irAte(p, "horarios", { dias: [] }),
  "revisao-sem-aviso": (p) => irAte(p, "revisao", { horarioTreino: "18:30" }),
  "revisao-menor-em-cutting": (p) => irAte(p, "revisao", { idade: "16", objetivo: "Cutting", experiencia: "Avançado" }),
  "revisao-sete-dias": (p) => irAte(p, "revisao", { dias: SEMANA }),
  "revisao-meta-no-piso": (p) => irAte(p, "revisao", { idade: "40", peso: "50", objetivo: "Cutting", atividade: /^Sedentário/ }),
  "revisao-zero-dias": (p) => irAte(p, "revisao", { dias: [] }),
}

for (const [nome, preparar] of Object.entries(CENARIOS)) {
  for (const tema of ["light", "dark"] as const) {
    test(`onboarding ${nome} — ${tema}`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: tema })
      await abrirOnboarding(page)
      await preparar(page)
      // Repouso: sem o anel de foco do último toque.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
      await page.mouse.move(0, 0)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `e2e/capturas/onboarding-fluxo/${nome}-${tema}-${testInfo.project.name}.png`, fullPage: true })
    })
  }
}
