// Capturas do Calendário v2 (fase 6b) nos dois temas e nos dois tamanhos:
// dezembro (hoje no painel), novembro (troca de era em 3/11) e o painel de um
// dia passado sob foco. Cenário ?eras=2; relógio em sexta 11/12/2026, 15h.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const SEXTA_15H = new Date("2026-12-11T15:00:00")
const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, rota: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&eras=2`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".calendario-v2__grade .k-anel")
  await esperarEstavel(page)
}

for (const tema of TEMAS) {
  for (const { nome, rota } of [
    { nome: "dezembro", rota: "/calendario" },
    { nome: "novembro", rota: "/calendario?mes=2026-11" },
  ]) {
    test(`calendário ${nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, rota, tema)
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
      await page.screenshot({ path: `e2e/capturas/calendario/${nome}-${tema}-${testInfo.project.name}.png`, fullPage: true })
    })
  }

  test(`calendário painel de um dia passado — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, "/calendario", tema)
    await page.locator('.calendario-v2__grade [data-data="2026-12-08"]').focus()
    await expect(page.locator(".calendario-v2__painel:visible")).toContainText("Ter · 8 dez")
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/calendario/painel-passado-${tema}-${testInfo.project.name}.png`, fullPage: true })
  })
}
