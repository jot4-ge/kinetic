// Interação da tela Progresso (fase 5) no harness em memória: seletor de
// período, registrar e corrigir peso no painel, e o retorno do segundo nível
// (/dia/:data e /calendario abertos pelo Progresso voltam para o Progresso).
// Quarta 29/07/2026 às 15:00.

import { test, expect, type Page } from "@playwright/test"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

async function abrir(page: Page, busca: string) {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/progresso")}&hoje=treino&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".progresso-tela")
}

const hero = (page: Page) => page.locator(".progresso-tela .k-hero")
const painel = (page: Page) => page.getByRole("dialog", { name: "Registrar peso" })
const tituloProgresso = (page: Page) => page.getByRole("heading", { level: 1, name: "Progresso" })

test("seletor de período: troca o intervalo do Hero e a variação do peso", async ({ page }) => {
  await abrir(page, "pesos=longa")
  await expect(page.getByRole("radio", { name: "30D" })).toBeChecked()
  await expect(hero(page)).toContainText(/30 jun – 29 jul/i)
  await expect(hero(page)).toContainText("em 30 dias")

  await page.getByRole("radio", { name: "7D" }).check()
  await expect(hero(page)).toContainText(/23 jul – 29 jul/i)
  await expect(hero(page)).toContainText("em 7 dias")
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(1)

  await page.getByRole("radio", { name: "1A" }).check()
  await expect(hero(page)).toContainText(/30 jul 2025 – 29 jul 2026/i)
})

test("registrar peso: valida, salva e o cartão mostra o valor", async ({ page }) => {
  await abrir(page, "pesos=vazio")
  await expect(page.getByText("Nenhum peso registrado ainda.", { exact: false })).toBeVisible()

  await page.getByRole("button", { name: "Registrar peso" }).click()
  await expect(painel(page)).toBeVisible()
  await painel(page).getByRole("button", { name: "Salvar" }).click()
  await expect(painel(page).getByText("Informe o peso.")).toBeVisible()

  await painel(page).getByLabel("Peso de hoje (kg)").fill("79,0")
  await painel(page).getByRole("button", { name: "Salvar" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(page.locator(".progresso-tela__numero-valor")).toHaveText("79,0")
  await expect(page.getByText("Uma pesagem no período.", { exact: false })).toBeVisible()

  // Reabrir: o peso de hoje vem preenchido e o botão vira "Atualizar".
  await page.getByRole("button", { name: "Registrar peso" }).click()
  await expect(painel(page).getByLabel("Peso de hoje (kg)")).toHaveValue("79,0")
  await expect(painel(page).getByRole("button", { name: "Atualizar" })).toBeVisible()
})

test("corrigir um peso em Últimos, sem apagar", async ({ page }) => {
  await abrir(page, "pesos=longa")
  await page.getByRole("button", { name: "Registrar peso" }).click()
  const ultimos = painel(page).locator(".painel-peso__lista")
  const quantos = await ultimos.locator("li").count()
  expect(quantos).toBeGreaterThan(0)
  await expect(ultimos.getByRole("button", { name: /^Apagar|Remover/ })).toHaveCount(0)

  await ultimos.getByRole("button", { name: /^Editar o peso de/ }).first().click()
  const campo = ultimos.getByLabel(/^Peso de .* \(kg\)$/)
  await campo.fill("abc")
  await ultimos.getByRole("button", { name: "Salvar" }).click()
  await expect(ultimos.getByText("Use apenas números.")).toBeVisible()

  await campo.fill("80,0")
  await ultimos.getByRole("button", { name: "Salvar" }).click()
  await expect(ultimos.locator("li").first()).toContainText("80,0 kg")
  await expect(ultimos.locator("li")).toHaveCount(quantos)
})

test("Constância: o dia abre em /dia/:data e o Voltar leva ao Progresso", async ({ page }) => {
  await abrir(page, "pesos=longa")
  await page.locator(".progresso-tela__aneis").getByRole("link", { name: /^27 jul/ }).click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  await page.getByRole("link", { name: "Voltar para o Progresso" }).click()
  await expect(tituloProgresso(page)).toBeVisible()
})

// Fase 6b (ADR-0025): o Calendário é v2 — no celular o Voltar fica no Hero;
// no PC, a trilha ("Progresso › Calendário") leva de volta. O dia aberto pelo
// Calendário volta ao Calendário (no mesmo mês), e o Calendário ao Progresso.
async function voltarDoCalendario(page: Page) {
  const voltar = page.getByRole("link", { name: "Voltar para o Progresso" })
  if (await voltar.isVisible()) await voltar.click()
  else await page.getByRole("navigation", { name: "Trilha" }).getByRole("link", { name: "Progresso" }).click()
}

test("Abrir calendário: o dia aberto nele volta ao Calendário, e o Calendário ao Progresso", async ({ page }) => {
  await abrir(page, "pesos=longa")
  await page.getByRole("link", { name: "Abrir calendário" }).click()
  await page.waitForSelector(".calendario-v2__grade")
  await expect(page.getByRole("navigation", { name: "Principal" }).locator("[aria-current='page']")).toHaveText("Progresso")

  await page.getByRole("button", { name: /^27 de julho de 2026/ }).click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Principal" }).locator("[aria-current='page']")).toHaveText("Progresso")
  await page.getByRole("link", { name: "Voltar para o Calendário" }).click()
  await expect(page.locator(".calendario-v2__grade")).toBeVisible()
  await expect(page.getByRole("heading", { name: /Julho 2026/ })).toBeVisible()

  await voltarDoCalendario(page)
  await expect(tituloProgresso(page)).toBeVisible()
})
