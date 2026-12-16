// O tema (claro/escuro/sistema) só se altera na tela Perfil: o controle existe
// em /perfil e não existe nas demais telas de produto. Harness em memória.
// (O botão da galeria de componentes é outra coisa — ver ui-interacao.spec.ts.)

import { test, expect, type Page } from "@playwright/test"

async function abrir(page: Page, rota: string, seletor: string) {
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(seletor)
}

const controleTema = (page: Page) => page.getByRole("button", { name: /^Tema:/ })

test("o controle de tema existe em /perfil e alterna a preferência", async ({ page }) => {
  await abrir(page, "/perfil", ".perfil__titulo")
  await expect(page.getByRole("heading", { name: "Aparência" })).toBeVisible()
  const controle = controleTema(page)
  await expect(controle).toHaveCount(1)
  await expect(controle).toBeVisible()

  await controle.click()
  await expect(controleTema(page)).toHaveAttribute("aria-label", /^Tema: Claro/)
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
})

const OUTRAS: { rota: string; seletor: string }[] = [
  { rota: "/hoje", seletor: ".hoje-tela" },
  { rota: "/calendario", seletor: "main, .app-shell" },
  { rota: "/progresso", seletor: "main, .app-shell" },
  { rota: "/historico", seletor: "main, .app-shell" },
]

for (const { rota, seletor } of OUTRAS) {
  test(`o controle de tema não existe em ${rota}`, async ({ page }) => {
    await abrir(page, rota, seletor)
    await page.evaluate(() => document.fonts.ready)
    await expect(controleTema(page)).toHaveCount(0)
  })
}
