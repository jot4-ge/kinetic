// Capturas do backup (ADR-0026) nos dois temas e nos dois tamanhos: o cartão
// "Seus dados" (com a mensagem de erro de um arquivo inválido), o painel
// "Importar backup" com o resumo do arquivo fictício e o aviso de substituir,
// e "Restaurar de um backup" no onboarding. O Perfil inteiro, com o cartão,
// está em perfil-visual.spec.ts.
//
// Harness em memória, sem banco; relógio fixo na quarta 29/07/2026, 15h.
// O "Backup de" mostra a hora local da exportação: o fuso é fixado em
// America/Sao_Paulo para a captura não depender da máquina.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

test.use({ timezoneId: "America/Sao_Paulo" })

const QUARTA_15H = new Date("2026-07-29T15:00:00-03:00")
const ARQUIVO_ATLETA = "e2e/fixtures/backup-atleta.json"
const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, tema: "light" | "dark", rota = "/perfil", busca = "pesos=serie&semana=atividades") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

async function escolher(page: Page, caminho: string) {
  const [seletor] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Importar backup" }).click()])
  await seletor.setFiles(caminho)
}

for (const tema of TEMAS) {
  test(`backup cartão com erro — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, tema)
    // Um arquivo que não é JSON (o seletor entrega pelo evento change).
    await page.locator(".seus-dados input[type=file]").evaluate((input: HTMLInputElement) => {
      const dt = new DataTransfer()
      dt.items.add(new File(["isto não é json"], "notas.json", { type: "application/json" }))
      input.files = dt.files
      input.dispatchEvent(new Event("change", { bubbles: true }))
    })
    const cartao = page.locator(".seus-dados")
    await expect(cartao.getByRole("alert")).toHaveText("Este arquivo não é um backup do Kinetic.")
    // Foco fora do botão: a captura mostra o estado de repouso.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await cartao.scrollIntoViewIfNeeded()
    await esperarEstavel(page)
    await cartao.screenshot({ path: `e2e/capturas/backup/cartao-erro-${tema}-${testInfo.project.name}.png` })
  })

  test(`backup painel importar — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, tema)
    await escolher(page, ARQUIVO_ATLETA)
    await expect(page.locator("dialog[open]")).toContainText("2 planos · 10 registros · 5 pesos · 2 atividades")
    await expect(page.locator("dialog[open]")).toContainText("28 jul 2026, 18:15 · Kinetic 1.0.0")
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/backup/painel-${tema}-${testInfo.project.name}.png` })
  })

  test(`backup onboarding restaurar — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, tema, "/onboarding", "plano=nenhum")
    await expect(page.getByRole("button", { name: "Restaurar de um backup" })).toBeVisible()
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/backup/onboarding-${tema}-${testInfo.project.name}.png`, fullPage: true })
  })
}
