// Dia sem exercícios e exercício que o app não conhece, nas telas (ADR-0030 e
// ADR-0031). Harness em memória, sem banco; usuário fictício "Atleta". O relógio
// fica na quarta 29/07/2026, 15h.

import { test, expect, type Page } from "@playwright/test"

// Em casa sem equipamento, a quarta fica vazia e a quinta tem treino.
const QUARTA_VAZIA = "&treino=Quarta,Quinta&local=casa-sem-equipamento&nivel=iniciante"

async function abrir(page: Page, rota: string, extra: string) {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&hoje=treino${extra}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const cartaoTreino = (page: Page) => page.locator(".hoje-tela__treino")
const visivel = (page: Page, texto: string | RegExp) => page.getByText(texto).filter({ visible: true }).first()

for (const rota of ["/hoje", "/dia/2026-07-08"]) {
  test(`dia sem exercícios em ${rota}: texto próprio, sem séries e sem botão`, async ({ page }) => {
    await abrir(page, rota, QUARTA_VAZIA)
    await expect(page.getByRole("heading", { level: 1, name: "Dia sem exercícios" })).toBeVisible()
    await expect(visivel(page, "Sem treino · 5 refeições previstas")).toBeVisible()
    await expect(cartaoTreino(page).getByRole("heading", { name: "Sem exercícios neste dia" })).toBeVisible()
    await expect(cartaoTreino(page)).toContainText("Seu plano ainda não tem exercícios para este dia.")
    await expect(cartaoTreino(page)).not.toContainText("séries")
    await expect(cartaoTreino(page).getByRole("button")).toHaveCount(0)
  })
}

test("dia sem exercícios com todas as refeições seguidas: Dia cumprido, sem depender do treino", async ({ page }) => {
  await abrir(page, "/dia/2026-07-15", QUARTA_VAZIA)
  await expect(page.getByRole("heading", { level: 1, name: "Dia cumprido" })).toBeVisible()
  await expect(cartaoTreino(page).getByRole("heading", { name: "Sem exercícios neste dia" })).toBeVisible()
})

test("dia sem exercícios na Semana: aparece, não conta e não abre o horário", async ({ page }) => {
  await abrir(page, "/hoje", QUARTA_VAZIA)
  await nav(page).getByRole("link", { name: "Semana" }).click()
  await expect(visivel(page, "Treino · sem exercícios")).toBeVisible()
  await expect(page.getByText("0 séries")).toHaveCount(0)
  await expect(visivel(page, "0/1")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Treino · sem exercícios/ })).toHaveCount(0)
})

test("dia sem exercícios no Calendário e no Diário: nunca 'não feito'", async ({ page }) => {
  await abrir(page, "/calendario", QUARTA_VAZIA)
  const quarta = page.locator('.calendario-v2__grade [data-data="2026-07-15"]')
  await expect(quarta).toHaveAttribute("aria-label", /sem exercícios/)
  await quarta.focus()
  await expect(page.locator(".calendario-v2__painel:visible")).toContainText("sem exercícios")
  await expect(page.locator(".calendario-v2__painel:visible")).not.toContainText("treino não feito")

  await abrir(page, "/diario", QUARTA_VAZIA)
  await expect(page.locator('.diario [data-data="2026-07-15"]')).toContainText("Sem exercícios")
})

for (const rota of ["/hoje", "/dia/2026-07-08"]) {
  test(`exercício que o app não conhece em ${rota}: aviso no fim, e o botão fica`, async ({ page }) => {
    await abrir(page, rota, "&exercicio=ausente")
    await expect(cartaoTreino(page).getByRole("listitem")).toHaveCount(3)
    await expect(cartaoTreino(page)).toContainText("1 exercício não aparece nesta versão do app. Atualize o app para ver.")

    await abrir(page, rota, "&exercicio=ausente-todos")
    await expect(cartaoTreino(page).getByRole("heading", { name: "Treino do dia" })).toBeVisible()
    await expect(cartaoTreino(page)).toContainText("Os exercícios deste treino não aparecem nesta versão do app. Atualize o app para ver.")
    await expect(cartaoTreino(page)).not.toContainText("séries")
    await expect(cartaoTreino(page).getByRole("button")).toHaveCount(1)
    await expect(page.getByText(/^Sem treino/)).toHaveCount(0)
  })
}

test("todos os exercícios desconhecidos na Semana: texto próprio, e o treino conta", async ({ page }) => {
  await abrir(page, "/semana", "&exercicio=ausente-todos")
  await expect(visivel(page, "Treino · exercícios indisponíveis")).toBeVisible()
  await expect(page.getByText("0 séries")).toHaveCount(0)
  await expect(visivel(page, /^\d\/5$/)).toBeVisible()
})
