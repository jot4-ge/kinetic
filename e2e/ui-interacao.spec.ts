// Interação dos controles de src/ui, sobre a página de visualização.

import { test, expect, type Page, type Locator } from "@playwright/test"

async function abrir(page: Page) {
  await page.goto("/e2e/harness/ui.html?tema=light")
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const secao = (page: Page, nome: string) => page.locator(`[data-componente="${nome}"]`)

test("Seguiu: tocar na posição ativa limpa (livre e controlado)", async ({ page }) => {
  await abrir(page)

  for (const rotulo of ["Café da manhã", "Almoço"]) {
    const grupo = secao(page, "Seguiu").getByRole("group", { name: rotulo })
    const seguiu = grupo.getByRole("button", { name: "Seguiu", exact: true })
    const nao = grupo.getByRole("button", { name: "Não seguiu" })

    await nao.click()
    await expect(nao).toHaveAttribute("aria-pressed", "true")
    await expect(seguiu).toHaveAttribute("aria-pressed", "false")

    await nao.click()
    await expect(nao).toHaveAttribute("aria-pressed", "false")
    await expect(seguiu).toHaveAttribute("aria-pressed", "false")

    await seguiu.click()
    await expect(seguiu).toHaveAttribute("aria-pressed", "true")
  }
})

test("Numero: − e + alteram o valor", async ({ page }) => {
  await abrir(page)
  const numero = secao(page, "Numero")
  const valor = numero.locator(".k-numero__valor")

  await numero.getByRole("button", { name: "Aumentar Peso" }).click()
  await expect(valor).toHaveText("81")
  await numero.getByRole("button", { name: "Diminuir Peso" }).click()
  await numero.getByRole("button", { name: "Diminuir Peso" }).click()
  await expect(valor).toHaveText("79")
})

async function contorno(alvo: Locator) {
  return alvo.evaluate((el) => {
    const estilo = getComputedStyle(el)
    return `${estilo.outlineStyle} ${estilo.outlineWidth}`
  })
}

test("Navegacao: Tab e Enter trocam o destino, com foco visível", async ({ page }) => {
  await abrir(page)
  const barra = secao(page, "Navegacao").getByRole("navigation").first()
  const hoje = barra.getByRole("link", { name: "Hoje" })
  const semana = barra.getByRole("link", { name: "Semana" })

  await hoje.focus()
  await page.keyboard.press("Tab")
  await expect(semana).toBeFocused()
  expect(await contorno(semana)).toBe("solid 2px")

  await page.keyboard.press("Enter")
  await expect(semana).toHaveAttribute("aria-current", "page")
  await expect(hoje).not.toHaveAttribute("aria-current")
  // O link não navega: a URL fica sem o #semana.
  expect(page.url()).not.toContain("#")
})

test("Colunas: a coluna no valor da meta encosta na linha", async ({ page }) => {
  await abrir(page)
  const colunas = secao(page, "Colunas")
  const topo = (alvo: Locator) => alvo.evaluate((el) => el.getBoundingClientRect().top)
  const linha = await topo(colunas.locator(".k-colunas__meta"))
  const coluna = (rotulo: string) => colunas.locator(".k-coluna", { hasText: rotulo }).locator("svg")

  expect(Math.abs((await topo(coluna("S2"))) - linha)).toBeLessThan(0.5) // 90%
  expect(await topo(coluna("S4"))).toBeLessThan(linha) // 96%, acima
  expect(await topo(coluna("S3"))).toBeGreaterThan(linha) // 78%, abaixo
})

test("alvos de toque têm pelo menos 44px", async ({ page }) => {
  await abrir(page)
  const pequenos = await page.evaluate(() =>
    [...document.querySelectorAll(".k-botao, .k-seguiu__btn, .k-nav__item, .k-campo__input, .k-numero__btn, .k-escolha__opcao")]
      // Painel fechado não é alvo de nada (o <dialog> fica fora da página).
      .filter((el) => !el.closest("dialog:not([open])"))
      .map((el) => ({ classe: el.className, caixa: el.getBoundingClientRect() }))
      .filter(({ caixa }) => caixa.width < 44 || caixa.height < 44)
      .map(({ classe, caixa }) => `${classe} ${caixa.width}×${caixa.height}`),
  )
  expect(pequenos).toEqual([])
})

test("movimento reduzido zera as transições", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await abrir(page)
  for (const seletor of [".k-hero", ".k-botao", ".k-seguiu__btn", ".k-barra__preenchimento"]) {
    const duracoes = await page.locator(seletor).first().evaluate((el) => getComputedStyle(el).transitionDuration)
    expect(duracoes.split(", ").every((d) => d === "0s")).toBe(true)
  }
})

test("o botão alterna o tema", async ({ page }) => {
  await abrir(page)
  await page.getByRole("button", { name: "Alternar tema" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
  await page.getByRole("button", { name: "Alternar tema" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
})

test("Escolha: clique e setas trocam a opção; só uma fica marcada", async ({ page }) => {
  await abrir(page)
  const grupo = secao(page, "Escolha").getByRole("group", { name: "Tipo de atividade" })
  await expect(grupo.getByRole("radio", { name: "Jiu-jítsu" })).toBeChecked()

  await grupo.getByRole("radio", { name: "Natação" }).click()
  await expect(grupo.getByRole("radio", { name: "Natação" })).toBeChecked()
  await expect(grupo.getByRole("radio", { name: "Jiu-jítsu" })).not.toBeChecked()

  await page.keyboard.press("ArrowRight")
  await expect(grupo.getByRole("radio", { name: "Outra" })).toBeChecked()
  await expect(grupo.getByRole("radio", { checked: true })).toHaveCount(1)
  expect(await grupo.locator(".k-escolha__opcao").first().evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
})

test("Escolha segmentada: setas trocam o período e cada opção tem 44px", async ({ page }) => {
  await abrir(page)
  const grupo = secao(page, "Escolha").getByRole("group", { name: "Período", exact: true })
  await grupo.getByRole("radio", { name: "30D" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(grupo.getByRole("radio", { name: "90D" })).toBeChecked()
  await expect(grupo.getByRole("radio", { checked: true })).toHaveCount(1)
  for (const opcao of await grupo.locator(".k-escolha__opcao").all()) {
    expect(await opcao.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
  }
})

test("Painel: abre com foco dentro, prende o Tab, fecha com Esc e devolve o foco", async ({ page }) => {
  await abrir(page)
  const abrirPainel = secao(page, "Painel").getByRole("button", { name: "Abrir painel" })
  await abrirPainel.click()

  const dialogo = page.getByRole("dialog", { name: "Adicionar atividade" })
  await expect(dialogo).toBeVisible()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab")
    expect(await dialogo.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }

  await page.keyboard.press("Escape")
  await expect(dialogo).toBeHidden()
  await expect(abrirPainel).toBeFocused()

  await abrirPainel.click()
  await dialogo.getByRole("button", { name: "Fechar" }).click()
  await expect(dialogo).toBeHidden()

  // Toque fora do painel (no fundo) também fecha.
  await abrirPainel.click()
  await page.mouse.click(5, 5)
  await expect(dialogo).toBeHidden()
})
