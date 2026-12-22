// Capturas da tela Perfil (identidade v2, fase 6a da remodelagem) nos dois
// temas e nos dois tamanhos: com Plano e sugestão de novo Plano (Cutting, peso
// 5,5% abaixo da base), com Plano sem sugestão (Bulk), sem Plano nenhum, e o
// Hero compacto ao rolar (celular).
//
// Harness em memória, sem banco; relógio fixo na quarta 29/07/2026, 15h (as
// pesagens da fixture são relativas a esse "hoje"; a jornada começa em
// 2/3/2026 e a era ativa em 6/7/2026).

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

const CENARIOS = [
  { nome: "sugestao", busca: "pesos=serie&objetivo=cutting&semana=atividades" },
  { nome: "bulk", busca: "pesos=serie&semana=atividades" },
  { nome: "sem-rotina", busca: "pesos=vazio" },
  { nome: "sem-plano", busca: "plano=nenhum" },
] as const

const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, busca: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/perfil")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".perfil-tela")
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
    test(`perfil ${cenario.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, cenario.busca, tema)
      await expect(page.getByRole("heading", { name: "Perfil", level: 1 })).toBeVisible()
      await semRolagemHorizontal(page)
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({
        path: `e2e/capturas/perfil/${cenario.nome}-${tema}-${testInfo.project.name}.png`,
        fullPage: true,
      })
    })
  }
}

for (const tema of TEMAS) {
  test(`perfil compacto ao rolar — ${tema}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "Hero compacto só no celular")
    await abrir(page, "pesos=serie&objetivo=cutting&semana=atividades", tema)
    await page.evaluate(() => window.scrollTo({ top: 640, behavior: "instant" }))
    await expect(page.locator(".perfil-tela.is-compacto")).toBeVisible()
    // Compacto: o nome no lugar do eyebrow.
    await expect(page.locator(".k-hero__eyebrow")).toHaveText("Atleta")
    await esperarEstavel(page, { rolagemEsperada: { y: 640 } })
    await page.screenshot({ path: `e2e/capturas/perfil/compacto-${tema}-${testInfo.project.name}.png` })
  })
}
