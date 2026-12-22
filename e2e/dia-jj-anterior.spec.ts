// /dia/:data com um Registro antigo de jiu-jítsu (jj_realizado = true, gravado
// antes da fase 4): o dia mostra "Jiu-jítsu · registro anterior" no fim da
// lista, sem horário, sem botão, sem editar nem apagar (ADR-0024).
//
// Harness em memória: a era ativa começa em 06/07/2026 e o 2º dia registrado
// (terça, 07/07) tem jj_realizado = true. Relógio fixo na quarta 29/07, 15h.
//
// CAPTURA_FASE=antes|depois escolhe a pasta (padrão: depois). Na rodada
// "antes" (código sem o adaptador) só se captura.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const QUARTA_15H = new Date("2026-07-29T15:00:00")
declare const process: { env: Record<string, string | undefined> }
const FASE = process.env.CAPTURA_FASE ?? "depois"
const DIA_COM_JJ = "/dia/2026-07-07"
const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(DIA_COM_JJ)}&hoje=treino`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".dia-tela")
  await esperarEstavel(page)
}

for (const tema of TEMAS) {
  test(`dia com jiu-jítsu de registro anterior — ${tema}`, async ({ page }, testInfo) => {
    await abrir(page, tema)
    const larguras = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }))
    expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)

    const pasta = `e2e/capturas/dia-jj/${FASE}`
    const nome = `dia-jj-anterior-${tema}-${testInfo.project.name}`
    if (FASE === "antes") {
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: true })
      return
    }

    const item = page.locator(".hoje-tela__livre--anterior")
    await expect(item).toHaveCount(1)
    await expect(item).toContainText("Jiu-jítsu · registro anterior")
    // Só leitura: nada clicável dentro do item.
    await expect(item.locator("button, a, [tabindex]")).toHaveCount(0)
    // No fim da lista do dia: depois dele, só o "Adicionar atividade".
    const seguinte = await item.evaluate((el) => el.nextElementSibling?.textContent ?? "")
    expect(seguinte).toContain("Adicionar atividade")

    await item.scrollIntoViewIfNeeded()
    await esperarEstavel(page)
    await page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: true })
  })
}

test("com uma atividade livre de Jiu-jítsu no mesmo dia, o registro anterior não se repete", async ({ page }) => {
  test.skip(FASE === "antes", "só na rodada depois")
  await abrir(page, "light")
  await expect(page.locator(".hoje-tela__livre--anterior")).toHaveCount(1)

  await page.getByRole("button", { name: "Adicionar atividade" }).click()
  const painel = page.getByRole("dialog", { name: "Adicionar atividade" })
  await painel.getByRole("radio", { name: "Jiu-jítsu" }).check()
  await painel.getByLabel("Hora").fill("18:00")
  await painel.getByLabel("Duração (min)").fill("90")
  await painel.getByRole("button", { name: /^Adicionar/ }).click()
  await expect(painel).toHaveCount(0)

  await expect(page.locator(".hoje-tela__livre--anterior")).toHaveCount(0)
  await expect(page.locator(".hoje-tela__livre")).toHaveCount(1)
})
