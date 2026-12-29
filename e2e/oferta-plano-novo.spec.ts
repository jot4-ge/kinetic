// Rotina informada no Perfil e oferta de Plano novo (ADR-0032). Harness em
// memória, sem banco; usuário fictício "Atleta"; quarta 29/07/2026, 15h.

import { test, expect, type Page } from "@playwright/test"

async function abrir(page: Page, busca: string, rota = "/perfil") {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".perfil-tela")
}

const cartao = (page: Page, titulo: string) =>
  page.locator(".k-cartao").filter({ has: page.getByRole("heading", { name: titulo, exact: true }) })

for (const rotina of ["igual", "dias-e-tempo", "restricoes", "sem-instantaneo"]) {
  test(`harness ?rotina=${rotina}: o Perfil abre com o Plano ativo`, async ({ page }) => {
    await abrir(page, `rotina=${rotina}`)
    await expect(cartao(page, "Plano atual")).toContainText("Era 3")
  })
}
