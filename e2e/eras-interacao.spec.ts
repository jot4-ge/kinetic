// Interação das Eras (fase 6b, ADR-0025) no harness em memória, cenário
// ?eras=2 (era 1 Bulk 6/7–3/11 arquivada; era 2 Cutting desde 3/11).
// Relógio: sexta 11/12/2026 às 15:00.

import { test, expect, type Page } from "@playwright/test"

const SEXTA_15H = new Date("2026-12-11T15:00:00")

async function abrir(page: Page, rota = "/perfil") {
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&eras=2`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const era = (page: Page, nome: string) => page.locator(".eras__era").filter({ has: page.getByRole("heading", { name: nome }) })

test("linha do tempo: atual primeiro, fim exibido na véspera da era seguinte, jornada", async ({ page }, testInfo) => {
  await abrir(page)
  await page.getByRole("link", { name: /^Eras/ }).click()
  await expect(page.getByRole("heading", { name: "Eras", level: 1 })).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")

  const marcos = page.locator("ol.eras__linha-do-tempo > li")
  await expect(marcos).toHaveCount(2)
  await expect(marcos.first()).toHaveClass(/is-atual/)

  const atual = era(page, "Era 2 · Cutting")
  await expect(atual).toContainText("Atual")
  await expect(atual).toContainText("desde 3 nov · 39 dias")
  await expect(atual).toContainText("kcal")
  const antiga = era(page, "Era 1 · Bulk")
  await expect(antiga).toContainText("6 jul – 2 nov · 120 dias")
  await expect(antiga).not.toContainText("Atual")

  const jornada = testInfo.project.name === "mobile" ? page.locator(".eras__jornada").first() : page.locator(".k-hero__extra")
  await expect(jornada).toContainText("6 jul")
  if (testInfo.project.name === "mobile") {
    await expect(page.locator(".k-hero__eyebrow")).toHaveText("2 planos")
  } else {
    await expect(page.getByRole("navigation", { name: "Trilha" })).toContainText("Eras")
    await expect(page.getByRole("heading", { name: "Como funciona" })).toBeVisible()
  }
})

test("'Ver no Diário' abre o Diário da era; o Voltar volta às Eras e depois ao Perfil", async ({ page }) => {
  await abrir(page)
  await page.getByRole("link", { name: /^Eras/ }).click()
  await era(page, "Era 1 · Bulk").getByRole("link", { name: /Ver no Diário/ }).click()
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
  await expect(page.locator(".diario__era").first()).toContainText("Era 1 · Bulk")
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")

  // Um dia da era, e a volta inteira: dia → Diário da era → Eras → Perfil.
  await page.locator('[data-data="2026-11-02"]').click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  await page.getByRole("link", { name: "Voltar para o Diário" }).click()
  await expect(page.locator(".diario__era").first()).toContainText("Era 1 · Bulk")
  await expect(page.locator('[data-data="2026-11-02"]')).toBeFocused()

  const voltar = page.getByRole("link", { name: "Voltar para as Eras" })
  if (await voltar.isVisible()) {
    await voltar.click()
    await expect(page.getByRole("heading", { name: "Eras", level: 1 })).toBeVisible()
    await page.getByRole("link", { name: "Voltar para o Perfil" }).click()
    await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
  }
})

test("acessibilidade: 'Ver no Diário' diz de qual era e tem 44px", async ({ page }) => {
  await abrir(page, "/eras")
  const link = era(page, "Era 1 · Bulk").getByRole("link", { name: /Ver no Diário/ })
  await expect(link).toHaveAccessibleDescription("Era 1 · Bulk")
  expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)
})
