// Rotina informada no Perfil e oferta de Plano novo (ADR-0032). Harness em
// memória, sem banco; usuário fictício "Atleta"; quarta 29/07/2026, 15h.

import { test, expect, type Page } from "@playwright/test"

async function abrir(page: Page, busca: string, rota = "/perfil") {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".perfil-tela")
}

const cartao = (page: Page, titulo: string) =>
  page.locator(".k-cartao").filter({ has: page.getByRole("heading", { name: titulo, exact: true }) })

for (const rotina of ["igual", "dias-e-tempo", "restricoes", "sem-instantaneo"]) {
  test(`harness ?rotina=${rotina}: o Perfil abre com o Plano ativo`, async ({ page }) => {
    await abrir(page, `rotina=${rotina}`)
    await expect(cartao(page, "Plano atual")).toContainText("Era 3")
  })
}

const painel = (page: Page) => page.locator("dialog[open]")
const suaRotina = (page: Page) => cartao(page, "Sua rotina")
// Os chips são rádios e caixas nativos, transparentes sobre o rótulo.
const marcar = (page: Page, grupo: string, opcao: string) =>
  painel(page).getByRole("group", { name: grupo, exact: true }).getByLabel(opcao, { exact: true }).click({ force: true })
const salvar = (page: Page) => painel(page).getByRole("button", { name: "Salvar" }).click()

test("sem rotina informada: nem cartão, nem editor", async ({ page }) => {
  await abrir(page, "pesos=serie&semana=atividades")
  await expect(suaRotina(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Editar rotina" })).toHaveCount(0)
})

test("editar a rotina: todos os campos são gravados e aparecem no resumo", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await expect(suaRotina(page)).toContainText("Seg · Qua · Sex")
  await suaRotina(page).getByRole("button", { name: "Editar rotina" }).click()

  await marcar(page, "Dias de treino", "Quarta-feira")
  await marcar(page, "Dias de treino", "Terça-feira")
  await marcar(page, "Tempo por treino", "45 min")
  await marcar(page, "Experiência", "Avançado")
  await marcar(page, "Local", "Casa com halteres")
  await marcar(page, "Refeições por dia", "4")
  await marcar(page, "Dia da Refeição Livre", "Dom")
  await marcar(page, "Qual refeição é livre", "Jantar")
  await marcar(page, "O que evitar", "Ovo")
  await marcar(page, "Suplementos que você usa", "Whey")
  await painel(page).getByLabel("Acordar").fill("06:00")
  await painel(page).getByLabel("Dormir").fill("22:00")
  await salvar(page)

  for (const texto of [
    "Seg · Ter · Sex", "45 min", "Avançado", "Casa com halteres", "4 por dia", "Domingo, no jantar", "06:00 às 22:00",
    "Lactose e ovo", "Whey e creatina",
  ]) await expect(suaRotina(page)).toContainText(texto)
})

test("menos de 12 horas acordado: o painel avisa no campo e não grava", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await page.getByRole("button", { name: "Editar rotina" }).click()
  await painel(page).getByLabel("Acordar").fill("12:00")
  await salvar(page)
  await expect(painel(page)).toContainText("Deixe ao menos 12 horas entre acordar e dormir.")
  await painel(page).getByRole("button", { name: "Fechar" }).click()
  await expect(suaRotina(page)).toContainText("07:00 às 23:00")
})
