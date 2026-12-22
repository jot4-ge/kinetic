// Capturas do Diário (fase 6b) nos dois temas e nos dois tamanhos: o Diário
// inteiro (dezembro e novembro, com o separador de era), o filtrado pela era 1
// e, no celular, rolado até a troca de era (o mês em vista no Hero compacto).
// Harness em memória, cenário ?eras=2; relógio fixo em sexta 11/12/2026, 15h.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const SEXTA_15H = new Date("2026-12-11T15:00:00")
const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, rota: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&eras=2`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".diario [data-data]")
  await esperarEstavel(page)
}

const mes = (page: Page, nome: RegExp) => page.locator(".diario__mes").getByRole("heading", { name: nome })

async function semRolagemHorizontal(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
}

for (const tema of TEMAS) {
  test(`diário — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, "/diario", tema)
    await semRolagemHorizontal(page)
    await page.screenshot({ path: `e2e/capturas/diario/inteiro-${tema}-${testInfo.project.name}.png` })
  })

  test(`diário filtrado pela era 1 — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, "/diario?era=fixture-era-1", tema)
    await semRolagemHorizontal(page)
    await page.screenshot({ path: `e2e/capturas/diario/era-1-${tema}-${testInfo.project.name}.png` })
  })

  test(`diário na troca de era — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, "/diario", tema)
    const botao = page.getByRole("button", { name: /^Carregar/ })
    await expect
      .poll(async () => {
        if (await mes(page, /^Outubro$/).count()) return true
        if ((await botao.count()) && (await botao.isEnabled())) await botao.click({ timeout: 1000 }).catch(() => {})
        return false
      })
      .toBe(true)
    // O ponteiro fica onde estava o "Carregar"; depois da rolagem cairia sobre
    // uma linha e o :hover dela entraria (ou não) na captura. Tira de cima.
    await page.mouse.move(0, 0)
    // Posição explícita (300 px acima do separador), conferida pelo
    // esperarEstavel: "center" variava alguns px com a altura do documento.
    const y = await page
      .locator(".diario__era")
      .first()
      .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY - 300))
    await page.evaluate((alvo) => window.scrollTo({ top: alvo, behavior: "instant" }), y)
    await esperarEstavel(page, { rolagemEsperada: { y } })
    if (testInfo.project.name === "mobile") await expect(page.locator(".k-hero__eyebrow")).toHaveText("nov 2026")
    await page.screenshot({ path: `e2e/capturas/diario/troca-de-era-${tema}-${testInfo.project.name}.png` })
  })
}
