// Avisos da geração no onboarding (ADR-0029): menor de 18 em Cutting e meta
// abaixo do piso aparecem antes de gravar, no primeiro Plano e na regeneração
// (quem já tem Plano). Harness em memória, sem banco;
// pessoas fictícias ("Atleta").

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const MENOR = "O app não gera Cutting para menores de 18 anos."
const PISO = "Sua meta foi ajustada ao mínimo do app (1.200 kcal); para um déficit maior, procure acompanhamento profissional."

const PISO_ACIMA_DO_GASTO = "Sua meta foi ajustada ao mínimo do app (1.200 kcal); para uma meta menor, procure acompanhamento profissional."

async function abrir(page: Page, busca: string) {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/onboarding")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

async function preencher(page: Page, idade: string, objetivo = "Cutting") {
  await page.getByLabel("Nome", { exact: true }).fill("Atleta")
  await page.getByLabel("Sexo", { exact: true }).selectOption("F")
  await page.getByLabel("Idade", { exact: true }).fill(idade)
  await page.getByLabel("Peso (kg)", { exact: true }).fill("55")
  await page.getByLabel("Altura (cm)", { exact: true }).fill("160")
  await page.getByLabel("Nível de atividade", { exact: true }).selectOption("Sedentario")
  await page.getByLabel("Objetivo", { exact: true }).selectOption(objetivo)
}

for (const tema of ["light", "dark"] as const) {
  test(`primeiro plano, menor em Cutting: avisa, deixa voltar e gera Manutenção — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await abrir(page, "plano=nenhum")
    await preencher(page, "16")
    await page.getByRole("button", { name: "Gerar plano" }).click()
    await expect(page.getByRole("heading", { name: "Antes de gerar" })).toBeVisible()
    await expect(page.getByRole("alert")).toContainText(MENOR)
    await expect(page.getByText("Isto arquiva seu plano atual.")).toHaveCount(0)
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/onboarding/aviso-menor-${tema}-${testInfo.project.name}.png`, fullPage: true })

    await page.getByRole("button", { name: "Cancelar" }).click()
    await expect(page.getByLabel("Idade", { exact: true })).toHaveValue("16")
    await page.getByRole("button", { name: "Gerar plano" }).click()
    await page.getByRole("button", { name: "Gerar plano" }).click()
    await page.getByRole("link", { name: "Perfil" }).first().click()
    await expect(page.locator(".perfil-tela__objetivo")).toHaveText("Manutenção")
  })

  test(`novo plano com a meta no piso: o aviso vem com a confirmação de arquivar — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await abrir(page, "")
    await preencher(page, "40")
    await page.getByRole("button", { name: "Continuar" }).click()
    await expect(page.getByRole("alert")).toHaveText(PISO)
    await expect(page.getByText("Isto arquiva seu plano atual.")).toBeVisible()
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/onboarding/aviso-piso-${tema}-${testInfo.project.name}.png`, fullPage: true })
  })

  test(`novo plano, menor em Cutting: avisa, arquiva o atual e gera Manutenção — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await abrir(page, "")
    await preencher(page, "16")
    await page.getByRole("button", { name: "Continuar" }).click()
    await expect(page.getByRole("heading", { name: "Gerar novo plano" })).toBeVisible()
    await expect(page.getByRole("alert")).toContainText(MENOR)
    await expect(page.getByText("Isto arquiva seu plano atual.")).toBeVisible()
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/onboarding/aviso-menor-regeneracao-${tema}-${testInfo.project.name}.png`, fullPage: true })
    await page.getByRole("button", { name: "Arquivar plano atual e gerar" }).click()
    await page.getByRole("link", { name: "Perfil" }).first().click()
    await expect(page.locator(".perfil-tela__objetivo")).toHaveText("Manutenção")
  })

  test(`novo plano com o piso acima do gasto: o aviso não fala em déficit — ${tema}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: tema })
    await abrir(page, "")
    // Gasto estimado de 1.127 kcal, abaixo do mínimo de 1.200.
    await preencher(page, "90")
    await page.getByRole("button", { name: "Continuar" }).click()
    await expect(page.getByRole("alert")).toHaveText(PISO_ACIMA_DO_GASTO)
    await esperarEstavel(page)
    await page.screenshot({ path: `e2e/capturas/onboarding/aviso-piso-acima-do-gasto-${tema}-${testInfo.project.name}.png`, fullPage: true })
  })
}

test("novo plano sem ajuste: só a confirmação de arquivar, sem aviso", async ({ page }) => {
  await abrir(page, "")
  await preencher(page, "30", "Bulk")
  await page.getByRole("button", { name: "Continuar" }).click()
  await expect(page.getByText("Isto arquiva seu plano atual.")).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("sem ajuste, o primeiro plano gera direto, sem a etapa a mais", async ({ page }) => {
  await abrir(page, "plano=nenhum")
  await preencher(page, "30", "Bulk")
  await page.getByRole("button", { name: "Gerar plano" }).click()
  await expect(page.getByRole("link", { name: "Hoje" }).first()).toHaveAttribute("aria-current", "page")
})
