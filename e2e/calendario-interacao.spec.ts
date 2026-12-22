// Interação do Calendário v2 (fase 6b, ADR-0025) no harness em memória,
// cenário ?eras=2; relógio na sexta 11/12/2026 às 15:00.

import { test, expect, type Page } from "@playwright/test"

const SEXTA_15H = new Date("2026-12-11T15:00:00")

async function abrir(page: Page, rota = "/perfil") {
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&eras=2`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const dia = (page: Page, data: string) => page.locator(`.calendario-v2__grade [data-data="${data}"]`)
const painel = (page: Page) => page.locator(".calendario-v2__painel:visible")

async function abrirPeloPerfil(page: Page) {
  await abrir(page)
  await page.getByRole("link", { name: /^Calendário/ }).click()
  await page.waitForSelector(".calendario-v2__grade [data-data]")
}

test("aberto pelo Perfil: Perfil aceso, contagens, coluna SEM e o painel de hoje sem checklist nem JJ", async ({ page }) => {
  await abrirPeloPerfil(page)
  await expect(page.getByRole("heading", { name: "Calendário", level: 1 })).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")
  await expect(page.getByRole("heading", { name: "Dezembro 2026" })).toBeVisible()

  const contagens = page.locator(".calendario-v2__contagens:visible")
  await expect(contagens).toContainText("completos")
  await expect(contagens).toContainText("parciais")
  await expect(page.locator(".calendario-v2__col--sem")).toHaveText("Sem")
  await expect(page.locator(".calendario-v2__semana").first()).toHaveText(/^\d+%$/)
  // Semanas só com dias futuros: traço.
  await expect(page.locator(".calendario-v2__semana").last()).toHaveText("–")

  await expect(painel(page)).toContainText("Sex · 11 dez")
  await expect(painel(page)).toContainText("Hoje")
  await expect(painel(page)).toContainText("Refeições")
  await expect(painel(page)).toContainText("3 de 5 · em andamento")
  await expect(painel(page)).toContainText("1,8 de")
  await expect(painel(page)).not.toContainText("Checklist")
  await expect(painel(page)).not.toContainText("Jiu-jítsu")

  // Nome acessível da célula: a data por extenso e as metas.
  await expect(dia(page, "2026-12-11")).toHaveAccessibleName(/^11 de dezembro de 2026, sexta-feira, hoje: refeições 3 de 5/)
  await expect(dia(page, "2026-12-12")).toHaveAttribute("aria-disabled", "true")
})

test("foco e ponteiro trocam o dia do painel", async ({ page }, testInfo) => {
  await abrirPeloPerfil(page)
  await dia(page, "2026-12-11").focus()
  await page.keyboard.press("ArrowLeft")
  await expect(dia(page, "2026-12-10")).toBeFocused()
  await expect(painel(page)).toContainText("Qui · 10 dez")
  await page.keyboard.press("Home")
  await expect(dia(page, "2026-12-06")).toBeFocused()
  await page.keyboard.press("End")
  await expect(dia(page, "2026-12-12")).toBeFocused()
  await expect(painel(page)).toContainText("Dia futuro")

  if (testInfo.project.name === "desktop") {
    await page.locator("body").click({ position: { x: 5, y: 5 } })
    await dia(page, "2026-12-03").hover()
    await expect(painel(page)).toContainText("Qui · 3 dez")
  }
})

test("teclado: PageUp troca o mês (e a URL guarda o mês)", async ({ page }) => {
  await abrirPeloPerfil(page)
  await dia(page, "2026-12-11").focus()
  await page.keyboard.press("PageUp")
  await expect(page.getByRole("heading", { name: "Novembro 2026" })).toBeVisible()
  await expect(dia(page, "2026-11-11")).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await expect(dia(page, "2026-11-04")).toBeFocused()
  // Botões trocam o mês sem roubar o foco.
  await page.getByRole("button", { name: "Próximo mês" }).click()
  await expect(page.getByRole("heading", { name: "Dezembro 2026" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Próximo mês" })).toBeFocused()
})

test("um dia aberto pelo Calendário volta ao Calendário no mesmo mês; o Calendário volta ao Perfil", async ({ page }) => {
  await abrirPeloPerfil(page)
  await page.getByRole("button", { name: "Mês anterior" }).click()
  await dia(page, "2026-11-20").click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")
  await page.getByRole("link", { name: "Voltar para o Calendário" }).click()
  await expect(page.getByRole("heading", { name: "Novembro 2026" })).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")

  const voltar = page.getByRole("link", { name: "Voltar para o Perfil" })
  if (await voltar.isVisible()) await voltar.click()
  else await page.getByRole("navigation", { name: "Trilha" }).getByRole("link", { name: "Perfil" }).click()
  await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
})

test("hoje abre a Hoje; dia futuro não abre", async ({ page }) => {
  await abrirPeloPerfil(page)
  // aria-disabled: o Playwright não clica sem force; a tela também ignora.
  await dia(page, "2026-12-12").click({ force: true })
  await expect(page.locator(".calendario-v2")).toBeVisible()
  await dia(page, "2026-12-11").click()
  await expect(page.locator(".hoje-tela:not(.dia-tela)")).toBeVisible()
})

test("?mes= abre o mês; inválido abre o mês de hoje", async ({ page }) => {
  // Espera a grade (a carga do mês) antes de conferir o título, como os outros
  // testes: com o servidor frio, o título pode passar dos 5 s do expect.
  await abrir(page, "/calendario?mes=2026-10")
  await page.waitForSelector(".calendario-v2__grade [data-data]")
  await expect(page.getByRole("heading", { name: "Outubro 2026" })).toBeVisible()
  await abrir(page, "/calendario?mes=2026-13")
  await page.waitForSelector(".calendario-v2__grade [data-data]")
  await expect(page.getByRole("heading", { name: "Dezembro 2026" })).toBeVisible()
})

test("acessibilidade: dias e setas do mês com 44px", async ({ page }) => {
  await abrir(page, "/calendario")
  for (const alvo of [dia(page, "2026-12-10"), dia(page, "2026-12-20"), page.getByRole("button", { name: "Mês anterior" })]) {
    const caixa = await alvo.boundingBox()
    expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44)
    expect(caixa?.width ?? 0).toBeGreaterThanOrEqual(44)
  }
})
