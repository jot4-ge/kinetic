// Capturas da página de visualização de src/ui, nos dois temas e nos dois
// tamanhos. Mesmo padrão dos outros specs visuais: evidência para revisão
// humana, sem comparação com baseline. A página não mostra datas reais, então
// não há relógio a fixar.

import { test, expect } from "@playwright/test"

const TEMAS = ["light", "dark"] as const

for (const tema of TEMAS) {
  test(`componentes — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await page.goto("/e2e/harness/ui.html")
    await page.waitForSelector("html[data-harness-pronto='sim']")
    await page.evaluate(() => document.fonts.ready)

    await expect(page.locator("[data-componente]")).toHaveCount(22)

    const larguras = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)

    await page.screenshot({
      path: `e2e/capturas/ui-${tema}-${testInfo.project.name}.png`,
      fullPage: true,
    })
  })
}
