// Capturas da tela Progresso (identidade v2, fase 5 da remodelagem) nos dois
// temas e nos dois tamanhos: série longa de pesagens (30D padrão, 7D e 90D),
// nenhum peso, uma pesagem só, primeiro dia de uso, uma pausa de 14 dias sem
// Registros, o Hero compacto ao rolar (celular) e o painel "Registrar peso".
//
// Harness em memória, sem banco; relógio fixo na quarta 29/07/2026, 15h (as
// pesagens da fixture são relativas a esse "hoje").

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

const CENARIOS = [
  { nome: "serie", busca: "pesos=longa&hoje=treino" },
  { nome: "sem-pesos", busca: "pesos=vazio&hoje=treino" },
  { nome: "unico", busca: "pesos=unico&hoje=treino" },
  { nome: "primeiro-dia", busca: "uso=primeiro-dia" },
  { nome: "pausa", busca: "pesos=longa&uso=pausa" },
] as const

const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, busca: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/progresso")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".progresso-tela")
  await esperarEstavel(page)
}

async function semRolagemHorizontal(page: Page) {
  const larguras = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)
}

for (const cenario of CENARIOS) {
  for (const tema of TEMAS) {
    test(`progresso ${cenario.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, cenario.busca, tema)
      const nome = `progresso-${cenario.nome}-${tema}-${testInfo.project.name}`
      const pasta = "e2e/capturas/progresso"

      await expect(page.getByRole("heading", { level: 1, name: "Progresso" })).toBeVisible()
      await expect(page.getByRole("heading", { name: "Constância" })).toBeVisible()
      await expect(page.getByRole("group", { name: "Período" })).toBeVisible()
      await expect(page.getByRole("radio", { name: "30D" })).toBeChecked()
      await expect(page.getByRole("list", { name: "Resumo do período" }).getByRole("listitem")).toHaveCount(3)
      await expect(page.locator(".progresso-tela__aneis > li")).toHaveCount(28)
      const nav = page.getByRole("navigation", { name: "Principal" })
      await expect(nav.getByRole("link", { name: "Progresso" })).toHaveAttribute("aria-current", "page")

      if (cenario.nome === "serie" || cenario.nome === "pausa") {
        await expect(page.locator(".progresso-tela__grafico svg[role='img']")).toBeVisible()
      } else {
        await expect(page.locator(".progresso-tela__grafico")).toHaveCount(0)
        await expect(page.locator(".progresso-tela__sem-grafico")).toBeVisible()
      }

      await semRolagemHorizontal(page)
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `${pasta}/${nome}-topo.png` })
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `${pasta}/${nome}-inteira.png`, fullPage: true })

      if (cenario.nome !== "serie") return

      // Rolada: no celular, Hero compacto preso no topo; no PC, nada muda.
      // Logo depois da captura inteira, como na Hoje, e rolando até as
      // métricas (longe do fim da página): a viewport visual da emulação
      // mobile fica alinhada à de layout.
      const heroTela = page.locator(".progresso-tela .k-hero")
      await page.locator(".progresso-tela__area-metricas").evaluate((el) =>
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 160),
      )
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      if (testInfo.project.name === "mobile") {
        await expect(heroTela).toHaveClass(/k-hero--compacto/)
        // Fim da transição de altura (324 → 128 px) antes de capturar.
        await expect.poll(() => heroTela.evaluate((el) => el.getBoundingClientRect().height)).toBe(128)
        await expect.poll(() => heroTela.evaluate((el) => el.getBoundingClientRect().top)).toBe(0)
      } else {
        await expect(heroTela).not.toHaveClass(/k-hero--compacto/)
      }
      await expect
        .poll(() => page.evaluate(() => (window.visualViewport ? window.visualViewport.pageTop - window.scrollY : 0)))
        .toBe(0)
      await esperarEstavel(page)
      await page.screenshot({ path: `${pasta}/${nome}-rolada.png` })
      await page.evaluate(() => window.scrollTo(0, 0))

      // Outros períodos: o gráfico e as métricas acompanham o seletor.
      for (const periodo of ["7D", "90D"] as const) {
        await page.getByRole("radio", { name: periodo }).check()
        await expect(page.getByRole("radio", { name: periodo })).toBeChecked()
        await semRolagemHorizontal(page)
        await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
        await page.screenshot({ path: `${pasta}/${nome}-${periodo}.png`, fullPage: true })
      }
      await page.getByRole("radio", { name: "30D" }).check()
      await page.evaluate(() => window.scrollTo(0, 0))

      // Painel aberto, com a lista "Últimos".
      await page.getByRole("button", { name: "Registrar peso" }).click()
      const painel = page.getByRole("dialog", { name: "Registrar peso" })
      await expect(painel).toBeVisible()
      await expect(painel.getByRole("heading", { name: "Últimos" })).toBeVisible()
      await esperarEstavel(page)
      await page.screenshot({ path: `${pasta}/${nome}-painel.png` })
    })
  }
}
