// Capturas das Eras (fase 6b) nos dois temas e nos dois tamanhos: duas eras
// (?eras=2) e três eras (a fixture padrão). Relógio fixo em 11/12/2026, 15h.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const SEXTA_15H = new Date("2026-12-11T15:00:00")
const TEMAS = ["light", "dark"] as const
const CENARIOS = [
  { nome: "duas-eras", busca: "&eras=2", eras: 2 },
  { nome: "tres-eras", busca: "", eras: 3 },
] as const

async function abrir(page: Page, busca: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/eras")}${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".eras .k-marco")
  await esperarEstavel(page)
}

for (const cenario of CENARIOS) {
  for (const tema of TEMAS) {
    test(`eras ${cenario.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, cenario.busca, tema)
      await expect(page.locator(".eras .k-marco")).toHaveCount(cenario.eras)
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
      await page.screenshot({ path: `e2e/capturas/eras/${cenario.nome}-${tema}-${testInfo.project.name}.png`, fullPage: true })
    })
  }
}
