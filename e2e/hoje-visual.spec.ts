// Capturas da tela Hoje (identidade v2, fase 3 da remodelagem) nos dois temas,
// nos dois tamanhos e nos três estados do dia, no topo e rolada.
//
// Harness em memória, sem banco; tema emulado por prefers-color-scheme. Os
// cenários (?hoje=) acrescentam Registros relativos ao dia do relógio, que o
// teste fixa: quarta 29/07/2026 (Perfil CEDO, 6 refeições, sessão de peito) e
// sexta 31/07/2026 (sem sessão de musculação) para o descanso.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const QUARTA_15H = new Date("2026-07-29T15:00:00")
const QUARTA_21H = new Date("2026-07-29T21:00:00")
const SEXTA_15H = new Date("2026-07-31T15:00:00")

const CENARIOS = [
  { nome: "treino", relogio: QUARTA_15H, titulo: "Dia de treino" },
  { nome: "descanso", relogio: SEXTA_15H, titulo: "Dia de descanso" },
  { nome: "cumprido", relogio: QUARTA_21H, titulo: "Dia cumprido" },
] as const

const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, cenario: string, relogio: Date, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(relogio)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/hoje")}&hoje=${cenario}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".hoje-tela")
  await esperarEstavel(page)
}

for (const cenario of CENARIOS) {
  for (const tema of TEMAS) {
    test(`hoje ${cenario.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, cenario.nome, cenario.relogio, tema)
      const nome = `hoje-${cenario.nome}-${tema}-${testInfo.project.name}`

      // A tela real: título do estado, as 6 (ou 5) refeições, a semana, o
      // destino Hoje aceso na navegação visível.
      await expect(page.getByRole("heading", { level: 1, name: cenario.titulo })).toBeVisible()
      await expect(page.locator(".hoje-tela__refeicao")).not.toHaveCount(0)
      await expect(page.getByRole("img", { name: /^Refeições seguidas por dia nesta semana/ })).toBeVisible()
      const nav = page.getByRole("navigation", { name: "Principal" })
      await expect(nav.getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")

      // Sem rolagem horizontal, nos dois tamanhos.
      const larguras = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)

      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `e2e/capturas/hoje/${nome}-topo.png` })
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `e2e/capturas/hoje/${nome}-inteira.png`, fullPage: true })

      // Rolada: no celular, Hero compacto preso no topo e o resumo compacto
      // embaixo dele; no PC o Hero não muda.
      // Rola até a semana ficar logo abaixo do topo compacto, como na
      // referência: o resumo completo já passou por baixo do Hero.
      await page.locator(".hoje-tela__semana").evaluate((el) =>
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 230),
      )
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      if (testInfo.project.name === "mobile") {
        await expect(page.locator(".k-hero")).toHaveClass(/k-hero--compacto/)
        await expect(page.locator(".hoje-tela__resumo-compacto")).toBeVisible()
        const topoHero = await page.locator(".k-hero").evaluate((el) => el.getBoundingClientRect().top)
        expect(topoHero).toBe(0)
      } else {
        await expect(page.locator(".k-hero")).not.toHaveClass(/k-hero--compacto/)
      }
      await esperarEstavel(page)
      await page.screenshot({ path: `e2e/capturas/hoje/${nome}-rolada.png` })
    })
  }
}

// Fase 4 (ADR-0023): a Atividade livre do dia aparece em "O dia", depois do
// treino, como cartão "livre"; fora isso a Hoje não muda (comparar com as
// capturas acima, sem ?semana=).
for (const tema of TEMAS) {
  test(`hoje com atividade livre — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await page.clock.setFixedTime(QUARTA_15H)
    await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/hoje")}&hoje=treino&semana=atividades`)
    await page.waitForSelector("html[data-harness-pronto='sim']")
    await page.waitForSelector(".hoje-tela")
    await esperarEstavel(page)

    const cartao = page.locator(".hoje-tela__livre")
    await expect(cartao).toHaveCount(1)
    await expect(cartao).toContainText("Remo")
    await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
    await page.screenshot({
      path: `e2e/capturas/hoje/hoje-atividade-livre-${tema}-${testInfo.project.name}-inteira.png`,
      fullPage: true,
    })
  })
}
