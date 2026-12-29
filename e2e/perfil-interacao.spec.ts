// Interação da tela Perfil (fase 6a) no harness em memória: seções com e sem
// Plano, sugestão de novo Plano, tema pelas três opções (persiste e vale nas
// outras telas), edição da Rotina pelo painel do dia, "Gerar novo plano",
// Eras e Calendário (Voltar leva ao Perfil; a barra acende Perfil) e
// acessibilidade (alvos de 44px, foco visível, link externo).
// Quarta 29/07/2026 às 15:00; jornada desde 2/3/2026, era ativa desde 6/7.

import { test, expect, type Page } from "@playwright/test"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

async function abrir(page: Page, busca = "pesos=serie&semana=atividades") {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/perfil")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".perfil-tela")
}

const painel = (page: Page) => page.locator("dialog[open]")
const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const cartao = (page: Page, titulo: string) =>
  page.locator(".k-cartao").filter({ has: page.getByRole("heading", { name: titulo }) })

test("com Plano: identidade, Plano atual, Rotina, Aparência, Eras, Calendário e rodapé", async ({ page }, testInfo) => {
  await abrir(page)
  await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Atleta", level: 2 })).toBeVisible()
  await expect(page.getByText("Bulk · desde 2 mar 2026")).toBeVisible()
  // 2/3 → 29/7, contando os dois dias.
  await expect(page.getByText("150 dias de uso")).toBeVisible()

  const metricas = testInfo.project.name === "mobile" ? page.locator(".perfil-tela__identidade") : page.locator(".k-hero__extra")
  await expect(metricas.locator(".k-metrica")).toHaveCount(3)
  await expect(metricas).toContainText("Meta")
  await expect(metricas).toContainText("79,4")

  const plano = cartao(page, "Plano atual")
  await expect(plano).toContainText("Era 3")
  await expect(plano).toContainText("desde 6 jul")
  await expect(plano).toContainText("24 dias")
  await expect(plano.locator(".perfil-tela__macro")).toHaveCount(3)
  await expect(plano.getByRole("button", { name: "Gerar novo plano" })).toHaveCount(1)

  await expect(cartao(page, "Rotina de treino").getByText("Toque num dia para editar")).toBeVisible()
  await expect(page.getByRole("radio", { name: "Sistema" })).toBeChecked()
  await expect(page.getByRole("link", { name: /^Eras/ })).toContainText("3 planos · desde 2 mar")
  await expect(page.getByRole("link", { name: /^Calendário/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Diário/ })).toContainText("Dia a dia, com atividades e peso")
  await expect(page.getByText("Seus dados ficam só neste aparelho.")).toBeVisible()
  await expect(page.getByText(/^Kinetic \d+\.\d+\.\d+/)).toBeVisible()

  // O Perfil não tem avatar no Hero: seria um link para a própria tela.
  await expect(page.locator(".k-hero").getByRole("link", { name: "Perfil" })).toHaveCount(0)
  // E o antigo "Progresso de peso" saiu.
  await expect(page.getByText("Progresso de peso")).toHaveCount(0)
})

test("sem Plano: Medalha, 'Nenhum plano ativo' e 'Criar plano'; Aparência, lista e rodapé continuam", async ({ page }) => {
  await abrir(page, "plano=nenhum")
  await expect(page.getByRole("heading", { name: "Nenhum plano ativo" })).toBeVisible()
  await expect(page.getByText("O Kinetic calcula meta e macros a partir dos seus dados. Leva poucos minutos.")).toBeVisible()
  await expect(page.locator(".k-hero__sub")).toHaveText("Atleta")
  await expect(page.locator(".k-hero__eyebrow")).toHaveText("")
  await expect(page.getByRole("heading", { name: "Plano atual" })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Rotina de treino" })).toHaveCount(0)
  await expect(page.getByRole("heading", { name: "Aparência" })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Eras/ })).toContainText("Nenhum plano ainda")
  await expect(page.getByText("Seus dados ficam só neste aparelho.")).toBeVisible()

  await page.getByRole("button", { name: "Criar plano" }).click()
  await expect(page.locator(".perfil-tela")).toHaveCount(0)
})

test("sugestão de novo Plano: aparece com o peso 5,5% abaixo da base e some sem divergência", async ({ page }) => {
  await abrir(page, "pesos=serie&objetivo=cutting")
  await expect(cartao(page, "Plano atual")).toContainText("Seu peso está 5,5% abaixo da base do Plano atual.")

  await abrir(page, "pesos=serie")
  await expect(cartao(page, "Plano atual")).not.toContainText("Seu peso está")
  await abrir(page, "pesos=vazio")
  await expect(cartao(page, "Plano atual")).not.toContainText("Seu peso está")
})

test("tema pelas três opções: persiste ao recarregar e vale nas outras telas", async ({ page }) => {
  await abrir(page)
  const html = page.locator("html")
  await expect(html).not.toHaveAttribute("data-theme")

  // Pelo teclado: o seletor é um grupo de rádios.
  await page.getByRole("radio", { name: "Sistema" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked()
  await expect(html).toHaveAttribute("data-theme", "light")

  await page.getByRole("radio", { name: "Escuro" }).check({ force: true })
  await expect(html).toHaveAttribute("data-theme", "dark")

  await page.reload()
  await page.waitForSelector(".perfil-tela")
  await expect(page.getByRole("radio", { name: "Escuro" })).toBeChecked()
  await expect(html).toHaveAttribute("data-theme", "dark")

  await nav(page).getByRole("link", { name: "Hoje" }).click()
  await page.waitForSelector(".hoje-tela")
  await expect(html).toHaveAttribute("data-theme", "dark")

  await nav(page).getByRole("link", { name: "Perfil" }).click()
  await page.getByRole("radio", { name: "Sistema" }).check({ force: true })
  await expect(html).not.toHaveAttribute("data-theme")
})

test("Rotina: tocar num dia de treino abre o horário daquele dia; salvar muda o resumo", async ({ page }) => {
  await abrir(page)
  const rotina = cartao(page, "Rotina de treino")
  const resumo = rotina.locator(".perfil-tela__resumo-linhas")
  await expect(resumo).not.toContainText("19:00")

  const segunda = rotina.getByRole("button", { name: /^Segunda-feira, dia de treino/ })
  await segunda.click()
  await expect(painel(page).getByRole("heading", { name: "Horário do treino" })).toBeVisible()
  await expect(painel(page).getByText("Vale para todas as segundas-feiras. Não altera o seu Plano.")).toBeVisible()
  await painel(page).getByLabel("Hora").fill("19:00")
  await painel(page).getByLabel("Duração (min)").fill("45")
  await painel(page).getByRole("button", { name: "Salvar" }).click()

  await expect(painel(page)).toHaveCount(0)
  await expect(resumo).toContainText("Seg · 19:00 · 45 min")
  await expect(segunda).toBeFocused()

  // Dias que não são de treino não são botões.
  await expect(rotina.getByRole("button", { name: /^Domingo/ })).toHaveCount(0)
})

test("Rotina sem horário: os dias do Plano com 'Sem horário definido'", async ({ page }) => {
  await abrir(page, "pesos=vazio")
  await expect(cartao(page, "Rotina de treino")).toContainText("Sem horário definido")
})

test("gerar novo plano mantém o horário e a duração da Rotina de treino", async ({ page }) => {
  await abrir(page)
  const resumo = cartao(page, "Rotina de treino").locator(".perfil-tela__resumo-linhas")
  await cartao(page, "Rotina de treino").getByRole("button", { name: /^Segunda-feira, dia de treino/ }).click()
  await painel(page).getByLabel("Hora").fill("19:00")
  await painel(page).getByLabel("Duração (min)").fill("45")
  await painel(page).getByRole("button", { name: "Salvar" }).click()
  await expect(resumo).toContainText("Seg · 19:00 · 45 min")

  await page.getByRole("button", { name: "Gerar novo plano" }).click()
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("button", { name: "Arquivar plano atual e gerar" }).click()
  await page.waitForSelector(".hoje-tela")

  await nav(page).getByRole("link", { name: "Perfil" }).click()
  await expect(cartao(page, "Plano atual")).toContainText("Era 4")
  await expect(resumo).toContainText("Seg · 19:00 · 45 min")
})

test("'Gerar novo plano' leva ao onboarding", async ({ page }) => {
  await abrir(page)
  await page.getByRole("button", { name: "Gerar novo plano" }).click()
  await expect(page.locator(".perfil-tela")).toHaveCount(0)
  await expect(page.getByRole("link", { name: /^Eras/ })).toHaveCount(0)
})

// Fase 6b: Eras e Diário são telas v2; no celular o Voltar está no Hero, no
// PC a trilha leva ao Perfil.
async function voltarAoPerfil(page: Page) {
  const voltar = page.getByRole("link", { name: "Voltar para o Perfil" })
  if (await voltar.isVisible()) await voltar.click()
  else await page.getByRole("navigation", { name: "Trilha" }).getByRole("link", { name: "Perfil" }).click()
}

test("Eras: abre as Eras, a barra acende Perfil e Voltar leva ao Perfil", async ({ page }) => {
  await abrir(page)
  await page.getByRole("link", { name: /^Eras/ }).click()
  await expect(page.getByRole("heading", { name: "Eras", level: 1 })).toBeVisible()
  await expect(nav(page).getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page")
  await voltarAoPerfil(page)
  await expect(page.locator(".perfil-tela")).toBeVisible()
})

test("Diário: abre o Diário, a barra acende Perfil e Voltar leva ao Perfil", async ({ page }) => {
  await abrir(page)
  await page.getByRole("link", { name: /^Diário/ }).click()
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
  await expect(nav(page).getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page")
  await voltarAoPerfil(page)
  await expect(page.locator(".perfil-tela")).toBeVisible()
})

test("Calendário: abre o mês, a barra acende Perfil e Voltar leva ao Perfil", async ({ page }) => {
  await abrir(page)
  await page.getByRole("link", { name: /^Calendário/ }).click()
  await expect(page.locator(".calendario-v2__grade")).toBeVisible()
  await expect(nav(page).getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page")
  await expect(nav(page).getByRole("link", { name: "Semana" })).not.toHaveAttribute("aria-current")
  await voltarAoPerfil(page)
  await expect(page.locator(".perfil-tela")).toBeVisible()
})

test("link do repositório abre em nova aba, com aviso para leitor de tela", async ({ page }) => {
  await abrir(page)
  const link = page.getByRole("link", { name: /github\.com\/jot4-ge\/kinetic/ })
  await expect(link).toHaveAttribute("target", "_blank")
  await expect(link).toHaveAttribute("rel", "noopener noreferrer")
  await expect(link).toHaveAccessibleName(/abre em nova aba/)
})

test("alvos de toque têm pelo menos 44px e o foco é visível", async ({ page }) => {
  await abrir(page)
  const alvos = page.locator(
    ".perfil-tela button:visible, .perfil-tela .k-linha-nav:visible, .perfil-tela .k-escolha__opcao:visible",
  )
  const n = await alvos.count()
  expect(n).toBeGreaterThan(8)
  for (let i = 0; i < n; i++) {
    const caixa = await alvos.nth(i).boundingBox()
    expect(caixa, `alvo ${i}`).not.toBeNull()
    expect(caixa!.height, `altura do alvo ${i}`).toBeGreaterThanOrEqual(44)
  }

  const eras = page.getByRole("link", { name: /^Eras/ })
  await eras.focus()
  const contorno = await eras.evaluate((el) => {
    const s = getComputedStyle(el)
    return `${s.outlineStyle} ${s.outlineWidth}`
  })
  expect(contorno).toBe("solid 2px")
})
