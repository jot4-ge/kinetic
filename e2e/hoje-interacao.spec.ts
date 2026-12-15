// Interação da tela Hoje (fase 3) no harness em memória: registrar refeições
// pelo cartão atual e pela lista, água, treino, navegação por teclado,
// alvos de toque e movimento reduzido. Quarta 29/07/2026 às 15:00, cenário
// "treino": as duas primeiras refeições já seguidas, 1,5 L de água.

import { test, expect, type Page, type Locator } from "@playwright/test"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

async function abrir(page: Page) {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/hoje")}&hoje=treino`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".hoje-tela")
}

const agora = (page: Page) => page.locator(".hoje-tela__agora")
const resumo = (page: Page) => page.locator(".hoje-tela__resumo")

test("Seguiu no cartão atual registra e passa para a próxima refeição", async ({ page }) => {
  await abrir(page)
  const nomeAtual = (await agora(page).locator("h2").textContent())!.trim()
  await expect(resumo(page).getByRole("img", { name: /^2 de 6$/ })).toBeVisible()

  await agora(page).getByRole("button", { name: "Seguiu", exact: true }).click()

  await expect(resumo(page).getByRole("img", { name: /^3 de 6$/ })).toBeVisible()
  await expect(agora(page).locator("h2")).not.toHaveText(nomeAtual)
  const item = page.locator(".hoje-tela__refeicao", { hasText: nomeAtual })
  await expect(item.getByText("— seguiu")).toBeAttached()
})

test("tocar numa refeição da lista abre o Seguiu; Não seguiu vira etiqueta e desfaz", async ({ page }) => {
  await abrir(page)
  const item = page.locator(".hoje-tela__refeicao").last()
  const botao = item.locator(".hoje-tela__refeicao-botao")

  await expect(botao).toHaveAttribute("aria-expanded", "false")
  await botao.click()
  await expect(botao).toHaveAttribute("aria-expanded", "true")

  const nao = item.getByRole("button", { name: "Não seguiu", exact: true })
  await nao.click()
  await expect(nao).toHaveAttribute("aria-pressed", "true")
  await expect(item.locator(".k-etiqueta", { hasText: "Não seguiu" })).toBeVisible()

  await nao.click()
  await expect(nao).toHaveAttribute("aria-pressed", "false")
  await expect(item.locator(".k-etiqueta", { hasText: "Não seguiu" })).toHaveCount(0)
})

test("água: +250 e −250 atualizam litros e copos", async ({ page }) => {
  await abrir(page)
  await expect(resumo(page).getByText("1,5 L", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Adicionar 250 ml de água" }).click()
  await expect(resumo(page).getByText("1,8 L", { exact: true })).toBeVisible()
  await expect(resumo(page).getByRole("img", { name: /^7 de \d+ copos$/ })).toBeVisible()
  await page.getByRole("button", { name: "Remover 250 ml de água" }).click()
  await expect(resumo(page).getByText("1,5 L", { exact: true })).toBeVisible()
})

test("treino concluído alterna e o estado é anunciado", async ({ page }) => {
  await abrir(page)
  const treino = page.getByRole("button", { name: "Treino concluído" })
  await expect(treino).toHaveAttribute("aria-pressed", "false")
  await treino.click()
  await expect(treino).toHaveAttribute("aria-pressed", "true")
})

async function contorno(alvo: Locator) {
  return alvo.evaluate((el) => {
    const estilo = getComputedStyle(el)
    return `${estilo.outlineStyle} ${estilo.outlineWidth}`
  })
}

test("navegação por teclado: Tab e Enter levam à Semana, com foco visível", async ({ page }) => {
  await abrir(page)
  const nav = page.getByRole("navigation", { name: "Principal" })
  const hoje = nav.getByRole("link", { name: "Hoje" })
  const semana = nav.getByRole("link", { name: "Semana" })

  await hoje.focus()
  await page.keyboard.press("Tab")
  await expect(semana).toBeFocused()
  expect(await contorno(semana)).toBe("solid 2px")

  await page.keyboard.press("Enter")
  await expect(page.locator(".calendario__moldura")).toBeVisible()
  await expect(nav.getByRole("link", { name: "Semana" })).toHaveAttribute("aria-current", "page")
  await expect(nav.getByRole("link", { name: "Hoje" })).not.toHaveAttribute("aria-current")
})

test("Perfil: o avatar do Hero (celular) e a navegação levam ao Perfil; Histórico acende Perfil", async ({ page }, testInfo) => {
  await abrir(page)
  const nav = page.getByRole("navigation", { name: "Principal" })
  if (testInfo.project.name === "mobile") {
    await page.locator(".k-hero").getByRole("link", { name: "Perfil" }).click()
  } else {
    await nav.getByRole("link", { name: "Perfil" }).click()
  }
  await expect(page.locator(".perfil__card").first()).toBeVisible()
  await expect(nav.getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page")

  await page.getByRole("button", { name: "Ver histórico de planos" }).click()
  await expect(page.locator(".historico__frontao")).toBeVisible()
  await expect(nav.getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page")
})

test("alvos de toque têm pelo menos 44px", async ({ page }) => {
  await abrir(page)
  // Abre um item da lista, para o Seguiu dele entrar na conta.
  await page.locator(".hoje-tela__refeicao-botao").last().click()
  const pequenos = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        ".hoje-tela .k-botao, .hoje-tela .k-seguiu__btn, .hoje-tela__refeicao-botao, .hoje-tela__avatar, .hoje-tela__check, .k-nav__item",
      ),
    ]
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) => ({ classe: el.className, caixa: el.getBoundingClientRect() }))
      .filter(({ caixa }) => caixa.width < 44 || caixa.height < 44)
      .map(({ classe, caixa }) => `${classe} ${caixa.width}×${caixa.height}`),
  )
  expect(pequenos).toEqual([])
})

test("Arco e controles têm nome acessível", async ({ page }) => {
  await abrir(page)
  await expect(resumo(page).getByRole("img", { name: /^Calorias do dia: \d+%, \d+ kcal restantes$/ })).toBeVisible()
  await expect(agora(page).getByRole("group")).toHaveAccessibleName(/.+/)
})

test("movimento reduzido: o recolher do Hero não anima", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await abrir(page)
  const duracao = await page.locator(".k-hero").evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(duracao.split(", ").every((d) => d === "0s")).toBe(true)
})
