// Divisão de treino pela rotina (ADR-0030) nas telas, e o backup de antes dela.
// Harness em memória, sem banco; usuário fictício "Atleta". ?treino= gera o Plano
// ativo com uma Rotina informada (o onboarding ainda não a envia).

import { test, expect, type Page } from "@playwright/test"

const TODOS = "Segunda,Terca,Quarta,Quinta,Sexta,Sabado,Domingo"

async function abrir(page: Page, rota: string, treino: string, dia = "2026-07-29") {
  await page.clock.setFixedTime(new Date(`${dia}T15:00:00`))
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&hoje=treino&treino=${treino}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const cartaoTreino = (page: Page) => page.locator(".hoje-tela__treino")
const dia = (page: Page, nome: RegExp) => page.getByRole("button", { name: nome }).filter({ visible: true }).first()

test("corpo inteiro: o nome curto em Hoje e na Semana, e a lista inteira ao abrir", async ({ page }) => {
  await abrir(page, "/hoje", "Segunda,Quarta,Sexta")
  await expect(cartaoTreino(page).getByRole("heading", { name: "Corpo inteiro" })).toBeVisible()
  await expect(cartaoTreino(page)).toContainText("6 exercícios")
  await cartaoTreino(page).getByRole("button", { name: /^\+ \d+ exercício/ }).click()
  await expect(cartaoTreino(page).getByRole("listitem")).toHaveCount(6)
  await nav(page).getByRole("link", { name: "Semana" }).click()
  await expect(page.getByText("Treino · Corpo inteiro").filter({ visible: true }).first()).toBeVisible()
})

test("sete dias: a sessão de abdômen em Hoje, e nenhum descanso na Semana", async ({ page }) => {
  await abrir(page, "/hoje", TODOS, "2026-07-28")
  await expect(cartaoTreino(page).getByRole("heading", { name: "Abdômen" })).toBeVisible()
  await nav(page).getByRole("link", { name: "Semana" }).click()
  await expect(dia(page, /^sexta-feira, 31 de jul, treino/)).toBeVisible()
  await expect(dia(page, /^domingo, 26 de jul, treino/)).toBeVisible()
  await nav(page).getByRole("link", { name: "Progresso" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

test("importar o backup antigo por cima: Hoje, Semana e Progresso voltam ao treino dele", async ({ page }) => {
  await abrir(page, "/perfil", TODOS)
  const [seletor] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Importar backup" }).click(),
  ])
  await seletor.setFiles("e2e/fixtures/backup-atleta.json")
  await page.locator("dialog[open]").getByRole("button", { name: "Substituir meus dados" }).click()
  await expect(page.getByText(/^Dados importados: 2 planos/)).toBeVisible()

  await nav(page).getByRole("link", { name: "Hoje" }).click()
  await expect(cartaoTreino(page).getByRole("heading", { name: "Peito", exact: true })).toBeVisible()
  await expect(cartaoTreino(page)).toContainText("4 exercícios")
  await nav(page).getByRole("link", { name: "Semana" }).click()
  await expect(dia(page, /^terça-feira, 28 de jul, treino feito/)).toBeVisible()
  await expect(dia(page, /^sexta-feira, 31 de jul, descanso/)).toBeVisible()
  await nav(page).getByRole("link", { name: "Progresso" }).click()
  await expect(page.getByText("78,9").first()).toBeVisible()
})
