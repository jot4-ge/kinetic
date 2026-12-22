// Capturas da tela Semana (identidade v2, fase 4 da remodelagem) nos dois temas
// e nos dois tamanhos: semana sem atividade livre nem Rotina, com atividades e
// Rotina, semana toda cumprida, um dia passado, um futuro de descanso e o
// painel "Adicionar atividade" aberto.
//
// Harness em memória, sem banco; relógio fixo na quarta 29/07/2026, 15h (a
// semana vai de 26/07 a 01/08; o Plano ativo tem sessão Seg/Ter/Qua/Qui/Sáb).

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const QUARTA_15H = new Date("2026-07-29T15:00:00")
const QUARTA_21H = new Date("2026-07-29T21:00:00")

const CENARIOS = [
  { nome: "vazia", busca: "hoje=treino", relogio: QUARTA_15H },
  { nome: "atividades", busca: "hoje=treino&semana=atividades", relogio: QUARTA_15H },
  { nome: "cumprida", busca: "hoje=cumprido&semana=atividades", relogio: QUARTA_21H },
] as const

const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, busca: string, relogio: Date, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(relogio)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/semana")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".semana-tela")
  await esperarEstavel(page)
}

// Seleciona um dia pela faixa (celular) ou pelo cartão (PC).
async function selecionarDia(page: Page, nomeAcessivel: RegExp) {
  await page.locator(".semana-tela__faixa-dia:visible, .semana-tela__cartao-dia-botao:visible")
    .filter({ has: page.locator(":scope") })
    .and(page.getByRole("button", { name: nomeAcessivel }))
    .click()
}

for (const cenario of CENARIOS) {
  for (const tema of TEMAS) {
    test(`semana ${cenario.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, cenario.busca, cenario.relogio, tema)
      const nome = `semana-${cenario.nome}-${tema}-${testInfo.project.name}`

      await expect(page.getByRole("heading", { level: 1, name: "Semana" })).toBeVisible()
      await expect(page.getByRole("heading", { name: "Próximos dias" })).toBeVisible()
      const nav = page.getByRole("navigation", { name: "Principal" })
      await expect(nav.getByRole("link", { name: "Semana" })).toHaveAttribute("aria-current", "page")
      await expect(page.getByRole("link", { name: "Ver mês" })).toBeVisible()

      const larguras = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)

      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `e2e/capturas/semana/${nome}-topo.png` })
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({ path: `e2e/capturas/semana/${nome}-inteira.png`, fullPage: true })

      if (cenario.nome !== "atividades") return

      // Dia passado (segunda 27, com treino e uma corrida) e futuro de descanso
      // (sexta 31, com uma caminhada).
      await selecionarDia(page, /^segunda-feira, 27 de jul/)
      await expect(page.getByRole("link", { name: "Editar dia" })).toBeVisible()
      await esperarEstavel(page)
      await page.locator(".semana-tela__dia").screenshot({ path: `e2e/capturas/semana/${nome}-dia-passado.png` })

      await selecionarDia(page, /^sexta-feira, 31 de jul/)
      await expect(page.locator(".semana-tela__dia").getByText("Prévia")).toBeVisible()
      await esperarEstavel(page)
      await page.locator(".semana-tela__dia").screenshot({ path: `e2e/capturas/semana/${nome}-dia-futuro.png` })

      // Painel aberto.
      await page.locator(".semana-tela__dia").getByRole("button", { name: "Adicionar atividade" }).click()
      const painel = page.getByRole("dialog", { name: "Adicionar atividade" })
      await expect(painel).toBeVisible()
      await painel.getByRole("radio", { name: "Jiu-jítsu" }).click()
      await painel.getByLabel("Hora").fill("10:00")
      await esperarEstavel(page)
      await page.screenshot({ path: `e2e/capturas/semana/${nome}-painel.png` })
    })
  }
}

// /dia/:data na identidade v2 (DiaTela): um dia passado com atividade livre
// (segunda 27, Corrida) e um dia anterior ao primeiro Plano.
for (const tema of TEMAS) {
  for (const { nome, rota, pronto } of [
    { nome: "dia-com-atividade", rota: "/dia/2026-07-27", pronto: ".hoje-tela__livre" },
    { nome: "dia-sem-plano", rota: "/dia/2020-01-06", pronto: ".dia-tela" },
  ]) {
    test(`${nome} — ${tema}`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: tema })
      await page.clock.setFixedTime(QUARTA_15H)
      await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&hoje=treino&semana=atividades`)
      await page.waitForSelector("html[data-harness-pronto='sim']")
      await page.waitForSelector(pronto)
      await esperarEstavel(page)
      await expect(page.getByRole("link", { name: "Voltar para a Semana" })).toBeVisible()
      const larguras = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))
      expect(larguras.scrollWidth).toBeLessThanOrEqual(larguras.innerWidth)
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({
        path: `e2e/capturas/semana/${nome}-${tema}-${testInfo.project.name}.png`,
        fullPage: true,
      })
    })
  }
}
