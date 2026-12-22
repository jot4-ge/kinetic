// Interação do Diário (fase 6b, ADR-0025) no harness em memória, cenário
// ?eras=2: era 1 Bulk de 6/7 a 3/11 (arquivada), era 2 Cutting desde 3/11;
// 14–20 out sem Registro; JJ antigo em 13 out; hoje parcial.
// Relógio: sexta 11/12/2026 às 15:00 (o pedido dizia "Qui 11/12"; a data é
// sexta — mantida a data).

import { test, expect, type Page } from "@playwright/test"

const SEXTA_15H = new Date("2026-12-11T15:00:00")

async function abrir(page: Page, rota = "/diario") {
  await page.clock.setFixedTime(SEXTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&eras=2`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const mes = (page: Page, nome: RegExp) => page.locator(".diario__mes").getByRole("heading", { name: nome })
const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const linha = (page: Page, data: string) => page.locator(`[data-data="${data}"]`)

async function carregarAte(page: Page, nome: RegExp) {
  // A carga automática (ao chegar perto do fim) pode correr junto: clica só
  // quando o botão está livre, até o mês aparecer.
  await expect
    .poll(async () => {
      if (await mes(page, nome).count()) return true
      const botao = page.getByRole("button", { name: /^Carregar/ })
      if ((await botao.count()) && (await botao.isEnabled())) await botao.click({ timeout: 1000 }).catch(() => {})
      return false
    })
    .toBe(true)
}

test("abre pelo Perfil; Perfil aceso; dezembro com hoje em andamento e o mês no Hero", async ({ page }, testInfo) => {
  await abrir(page, "/perfil")
  await page.getByRole("link", { name: /^Diário/ }).click()
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")
  await expect(mes(page, /^Dezembro$/)).toBeVisible()

  const hoje = linha(page, "2026-12-11")
  await expect(hoje).toContainText("Sex 11 dez")
  await expect(hoje).toContainText("Hoje")
  await expect(hoje).toContainText("em andamento")
  await expect(hoje).toContainText("Refeições 3 de 5")
  await expect(hoje).toContainText("Jiu-jítsu · 20:00 · 90 min")
  // O anel tem nome próprio.
  await expect(hoje.getByRole("img")).toHaveAccessibleName(/^Dia 11, hoje: refeições 3 de 5/)
  await expect(linha(page, "2026-12-09")).toContainText("78,4 kg")

  if (testInfo.project.name === "mobile") {
    await expect(page.locator(".k-hero--compacto")).toBeVisible()
    await expect(page.locator(".k-hero__eyebrow")).toHaveText("dez 2026")
    await expect(page.getByRole("link", { name: "Voltar para o Perfil" })).toBeVisible()
  } else {
    // PC: a trilha no lugar do Voltar.
    const trilha = page.getByRole("navigation", { name: "Trilha" })
    await expect(trilha).toContainText("Perfil")
    await expect(trilha).toContainText("Dezembro 2026")
    await expect(trilha.locator("[aria-current='page']")).toHaveText("Diário")
    await expect(page.getByRole("link", { name: "Voltar para o Perfil" })).toBeHidden()
    await expect(page.locator(".k-hero__extra .k-metrica")).toHaveCount(3)
    await expect(page.locator(".diario__resumo")).toContainText("kg no mês")
    await trilha.getByRole("link", { name: "Perfil" }).click()
    await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
  }
})

test("a linha de hoje abre a Hoje", async ({ page }) => {
  await abrir(page)
  await linha(page, "2026-12-11").click()
  await expect(page.locator(".hoje-tela:not(.dia-tela)")).toBeVisible()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Hoje")
})

test("um dia abre /dia/:data; o Voltar devolve ao Diário, no mesmo mês, com o foco na linha", async ({ page }) => {
  await abrir(page, "/perfil")
  await page.getByRole("link", { name: /^Diário/ }).click()
  await carregarAte(page, /^Novembro$/)
  await linha(page, "2026-11-20").click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  // Aberto do Diário: Perfil aceso, e o Voltar diz para onde vai.
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")
  await page.getByRole("link", { name: "Voltar para o Diário" }).click()
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
  await expect(mes(page, /^Novembro$/)).toBeVisible()
  await expect(linha(page, "2026-11-20")).toBeFocused()
  // E o Diário, de volta, ainda volta ao Perfil.
  const paraPerfil = page.getByRole("link", { name: "Voltar para o Perfil" })
  if (await paraPerfil.isVisible()) await paraPerfil.click()
  else await page.getByRole("navigation", { name: "Trilha" }).getByRole("link", { name: "Perfil" }).click()
  await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
})

test("separador de era, início da era, sequência sem Registro agrupada (sem link) e JJ antigo", async ({ page }) => {
  await abrir(page)
  await carregarAte(page, /^Outubro$/)
  await expect(linha(page, "2026-11-03")).toContainText("início da era 2")
  await expect(linha(page, "2026-11-03")).toContainText("79,6 kg")
  const separador = page.locator(".diario__era").filter({ hasText: "Era 1 · Bulk" })
  await expect(separador).toContainText("6 jul – 2 nov")

  const grupo = page.locator(".diario__linha").filter({ hasText: "14–20 out" })
  await expect(grupo).toContainText("sem registros, 7 dias")
  await expect(grupo.getByRole("link")).toHaveCount(0)
  await expect(grupo.getByRole("img")).toHaveAccessibleName("De 14 a 20 de out: sem registros")

  await expect(linha(page, "2026-10-13")).toContainText("Jiu-jítsu · registro anterior")

  // Treino com muitos grupos: dois e "+N" na tela; todos no nome da linha.
  const sabado = linha(page, "2026-10-31")
  await expect(sabado).toContainText("Treino · Quadríceps, isquiotibiais +3")
  await expect(sabado).toHaveAccessibleName(/Treino · Quadríceps, isquiotibiais, panturrilha, abdômen e costas/)
})

test("filtro por era: cabeçalho com 'Ver tudo'; termina no início da era", async ({ page }) => {
  await abrir(page, "/eras")
  await abrir(page, "/diario?era=fixture-era-1")
  const cabeca = page.locator(".diario__era").first()
  await expect(cabeca).toContainText("Era 1 · Bulk")
  await expect(cabeca).toContainText("6 jul – 2 nov")
  // O mês mais recente da era 1 é novembro; dezembro não aparece.
  await expect(mes(page, /^Novembro$/)).toBeVisible()
  await expect(mes(page, /^Dezembro$/)).toHaveCount(0)
  await expect(linha(page, "2026-11-03")).toHaveCount(0)
  await carregarAte(page, /^Julho$/)
  await expect(page.getByText("Início da era 1 · Seg 6 jul")).toBeVisible()

  await cabeca.getByRole("link", { name: "Ver tudo" }).click()
  await expect(mes(page, /^Dezembro$/)).toBeVisible()
  await expect(page.locator(".diario__era").filter({ hasText: "Ver tudo" })).toHaveCount(0)
})

test("era desconhecida vale o Diário inteiro", async ({ page }) => {
  await abrir(page, "/diario?era=nao-existe")
  await expect(mes(page, /^Dezembro$/)).toBeVisible()
  await expect(page.getByRole("link", { name: "Ver tudo" })).toHaveCount(0)
})

test("'Ver mês' abre o Calendário; o Voltar devolve ao Diário", async ({ page }) => {
  await abrir(page, "/perfil")
  await page.getByRole("link", { name: /^Diário/ }).click()
  await page.getByRole("link", { name: /Ver mês de dezembro 2026 no calendário/ }).click()
  await expect(nav(page).locator("[aria-current='page']")).toHaveText("Perfil")
  // O Calendário abre no mês da seção.
  await expect(page.getByRole("heading", { name: "Dezembro 2026" })).toBeVisible()
  const voltar = page.getByRole("link", { name: "Voltar para o Diário" })
  if (await voltar.isVisible()) await voltar.click()
  else await page.getByRole("navigation", { name: "Trilha" }).getByRole("link", { name: "Diário" }).click()
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
})

test("acessibilidade: alvos de 44px nas linhas e no 'Ver mês'", async ({ page }) => {
  await abrir(page)
  for (const alvo of [linha(page, "2026-12-10"), page.locator(".diario__ver-mes").first(), page.locator(".diario__carregar")]) {
    const caixa = await alvo.boundingBox()
    expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44)
  }
})
