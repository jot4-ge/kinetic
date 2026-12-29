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

// ─── Pergunta ao salvar e geração com a rotina ───────────────────────────────

const editar = (page: Page) => suaRotina(page).getByRole("button", { name: "Editar rotina" }).click()
const convite = (page: Page) => cartao(page, "Plano atual").locator(".perfil-tela__sugestao")
const irPara = (page: Page, nome: string) => page.getByRole("navigation").getByRole("link", { name: nome }).first().click()

async function mudarDiasETempo(page: Page) {
  await editar(page)
  await marcar(page, "Dias de treino", "Terça-feira")
  await marcar(page, "Tempo por treino", "45 min")
  await salvar(page)
}

test("salvar sem mudar nada, ou voltar ao que era: não pergunta", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await editar(page)
  await salvar(page)
  await expect(painel(page)).toHaveCount(0)
})

test("manter o atual: fecha, a mudança fica salva e o Plano não muda", async ({ page }) => {
  await abrir(page, "rotina=igual")
  const antes = await cartao(page, "Plano atual").locator(".perfil-tela__macros").innerText()
  await mudarDiasETempo(page)
  await expect(painel(page)).toContainText("Sua rotina mudou: dias de treino e tempo. O plano atual é da rotina anterior.")
  await painel(page).getByRole("button", { name: "Manter o atual" }).click()

  await expect(painel(page)).toHaveCount(0)
  await expect(suaRotina(page)).toContainText("Seg · Ter · Qua · Sex")
  await expect(cartao(page, "Plano atual")).toContainText("Era 3")
  await expect(cartao(page, "Plano atual").locator(".perfil-tela__macros")).toHaveText(antes, { useInnerText: true })
  // A Rotina de treino segue os dias do Plano, que são os de antes.
  await expect(cartao(page, "Rotina de treino").getByRole("button")).toHaveCount(3)
})

for (const [como, fechar] of [
  ["Esc", (page: Page) => page.keyboard.press("Escape")],
  ["o X", (page: Page) => painel(page).getByRole("button", { name: "Fechar" }).click()],
] as const) {
  test(`fechar com ${como} vale como manter o atual`, async ({ page }) => {
    await abrir(page, "rotina=igual")
    await editar(page)
    await marcar(page, "O que evitar", "Ovo")
    await salvar(page)
    await expect(painel(page)).toContainText("O plano atual não considera as restrições que você mudou.")
    await fechar(page)
    await expect(painel(page)).toHaveCount(0)
    await expect(suaRotina(page)).toContainText("Lactose e ovo")
    await expect(cartao(page, "Plano atual")).toContainText("Era 3")
  })
}

test("gerar: resumo, confirmação e Plano novo com a rotina; o anterior vai para as Eras", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await mudarDiasETempo(page)
  await painel(page).getByRole("button", { name: "Gerar plano novo" }).click()

  await expect(page.getByRole("heading", { name: "Novo plano" })).toBeVisible()
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Atleta")
  await expect(page.getByRole("region", { name: "Sua rotina" })).toContainText("Seg · Ter · Qua · Sex")
  await page.getByRole("button", { name: "Continuar" }).click()
  // Aviso que só existe com a rotina enviada ao Motor.
  await expect(page.getByRole("alert")).toContainText("Confira os rótulos")
  await page.getByRole("button", { name: "Arquivar plano atual e gerar" }).click()

  await expect(page.locator(".hoje-tela")).toBeVisible()
  await irPara(page, "Perfil")
  await expect(cartao(page, "Plano atual")).toContainText("Era 4")
  await expect(cartao(page, "Rotina de treino").getByRole("button")).toHaveCount(4)
  // Plano e rotina iguais outra vez: sem convite, e salvar de novo não pergunta.
  await expect(convite(page)).toHaveCount(0)
  await editar(page)
  await salvar(page)
  await expect(painel(page)).toHaveCount(0)
})

test("cancelar a geração: o Plano continua, a mudança também", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await mudarDiasETempo(page)
  await painel(page).getByRole("button", { name: "Gerar plano novo" }).click()
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("button", { name: "Cancelar" }).click()
  await expect(page.getByRole("region", { name: "Sua rotina" })).toContainText("Seg · Ter · Qua · Sex")
  // Nada foi gravado ao cancelar: gerar depois dá a Era 4, não a 5.
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("button", { name: "Arquivar plano atual e gerar" }).click()
  await expect(page.locator(".hoje-tela")).toBeVisible()
  await irPara(page, "Perfil")
  await expect(cartao(page, "Plano atual")).toContainText("Era 4")
})

test("treino fora do período: diz qual, deixa ajustar e então gera", async ({ page }) => {
  await abrir(page, "rotina=dias-e-tempo&horario=fora")
  await cartao(page, "Plano atual").getByRole("button", { name: "Gerar novo plano" }).click()
  await expect(painel(page).getByRole("alert")).toContainText(
    "O treino de segunda-feira (05:00) fica fora do período entre acordar (07:00) e dormir (23:00).")
  await painel(page).getByRole("button", { name: "Ajustar horário do treino" }).click()
  await painel(page).getByLabel("Hora", { exact: true }).fill("18:00")
  await salvar(page)
  await expect(painel(page)).toHaveCount(0)

  await cartao(page, "Plano atual").getByRole("button", { name: "Gerar novo plano" }).click()
  await page.getByRole("button", { name: "Continuar" }).click()
  await page.getByRole("button", { name: "Arquivar plano atual e gerar" }).click()
  await expect(page.locator(".hoje-tela")).toBeVisible()
})

test("treino fora do período, direto no formulário: a mesma mensagem, sem gerar", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await page.goto("/e2e/harness/index.html?rota=/onboarding&rotina=dias-e-tempo&horario=fora")
  await page.getByRole("button", { name: "Continuar" }).click()
  await expect(page.getByRole("alert")).toContainText("O treino de segunda-feira (05:00) fica fora do período")
  await expect(page.getByRole("button", { name: "Arquivar plano atual e gerar" })).toHaveCount(0)
})

test("sem rotina informada: o formulário de Plano não ganha resumo", async ({ page }) => {
  await abrir(page, "pesos=serie")
  await page.getByRole("button", { name: "Gerar novo plano" }).click()
  await expect(page.getByRole("heading", { name: "Novo plano" })).toBeVisible()
  await expect(page.getByText("Sua rotina")).toHaveCount(0)
})

// ─── Convite no cartão "Plano atual" e aviso do backup ───────────────────────

const ROTINA_MUDOU = "Sua rotina mudou: dias de treino e tempo. O plano atual é da rotina anterior."

test("manter mostra o convite; desfazer a mudança o tira", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await expect(convite(page)).toHaveCount(0)
  await mudarDiasETempo(page)
  await painel(page).getByRole("button", { name: "Manter o atual" }).click()
  await expect(convite(page)).toContainText(ROTINA_MUDOU)

  await editar(page)
  await marcar(page, "Dias de treino", "Terça-feira")
  await marcar(page, "Tempo por treino", "60 min")
  await salvar(page)
  await expect(painel(page)).toHaveCount(0)
  await expect(convite(page)).toHaveCount(0)
})

for (const [nome, busca, texto] of [
  ["restrições", "rotina=restricoes", "O plano atual não considera as restrições que você mudou."],
  ["Plano sem rotina", "rotina=sem-instantaneo", "O plano atual foi feito sem a sua rotina."],
  ["peso e rotina juntos, num convite só", "rotina=dias-e-tempo&pesos=serie&objetivo=cutting",
    `Seu peso está 5,5% abaixo da base do Plano atual. ${ROTINA_MUDOU}`],
  ["só peso, com a rotina igual", "rotina=igual&pesos=serie&objetivo=cutting", "Seu peso está 5,5% abaixo da base do Plano atual."],
] as const) {
  test(`convite: ${nome}`, async ({ page }) => {
    await abrir(page, busca)
    await expect(convite(page)).toHaveCount(1)
    await expect(convite(page).locator("span").last()).toHaveText(texto)
  })
}

test("aviso do backup: cita as restrições só para quem tem rotina informada", async ({ page }) => {
  await abrir(page, "rotina=igual")
  await expect(cartao(page, "Seus dados")).toContainText(
    "O arquivo inclui seus dados, com peso e restrições alimentares. Guarde num lugar seguro.")
  await abrir(page, "pesos=serie")
  await expect(cartao(page, "Seus dados")).toContainText("O backup é um arquivo com seus planos, registros, pesos e atividades.")
})
