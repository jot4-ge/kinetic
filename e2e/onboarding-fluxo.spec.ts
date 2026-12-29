// O primeiro uso por passos (ADR-0033): o caminho completo, voltar sem perder dados,
// erros de cada campo, menores, zero e sete dias, horários, edição pela revisão.
// "Restaurar de um backup" está em backup-interacao.spec.ts.

import { test, expect, type Page } from "@playwright/test"
import {
  abrirOnboarding, continuar, escolher, irAte, noPasso, opcao, responderDias, responderObjetivo, responderVoce, voltar,
  voltarDoAparelho,
} from "./util/onboarding"

const gravacoes = (page: Page) =>
  page.evaluate(() => {
    const c = (window as unknown as { __consultas: Record<string, number> }).__consultas
    return (c["planos.arquivarEAtivar"] ?? 0) + (c["planos.salvar"] ?? 0) + (c["usuarios.salvar"] ?? 0)
  })
const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })
const abrirAba = (page: Page, nome: string) => nav(page).getByRole("link", { name: nome }).click()

test("primeiro uso completo: nada é gravado antes da revisão, e o Plano sai da rotina informada", async ({ page }) => {
  await abrirOnboarding(page)
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Passo 1 de 6")
  await expect(page.getByRole("button", { name: "Voltar" })).toHaveCount(0)
  await expect(page.locator(".app-header")).toHaveCount(0)
  await irAte(page, "revisao", { horarioTreino: "18:30" })
  await expect(page.getByText("Passo 6 de 6")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Avisos" })).toHaveCount(0)
  await expect(page.getByText("76,5 kg")).toBeVisible()
  expect(await gravacoes(page)).toBe(0)

  await page.getByRole("button", { name: "Gerar plano" }).click()
  await expect(nav(page).getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")
  expect(await gravacoes(page)).toBe(2)

  await abrirAba(page, "Perfil")
  const rotina = page.locator(".resumo-rotina")
  await expect(rotina).toContainText("Seg · Qua · Sex")
  await expect(rotina).toContainText("4 por dia")
  await expect(page.getByText("O plano atual foi feito sem a sua rotina.")).toHaveCount(0)
  await abrirAba(page, "Semana")
  await expect(page.getByText("18:30").first()).toBeVisible()
})

test("depois de gerar, o voltar do aparelho não reabre os passos", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "revisao")
  await page.getByRole("button", { name: "Gerar plano" }).click()
  await expect(nav(page).getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")
  await voltarDoAparelho(page)
  await expect(nav(page).getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("heading", { name: "Novo plano" })).toHaveCount(0)
})

test("voltar, pelo botão e pelo aparelho, não perde o que foi digitado", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "horarios")
  await page.getByLabel("Acordar").fill("05:30")
  await page.getByLabel("Todos os dias de treino").fill("18:00")
  await voltar(page)
  await noPasso(page, "Como você treina")
  await expect(opcao(page, "Experiência", "Intermediário")).toBeChecked()
  await voltarDoAparelho(page)
  await noPasso(page, "Dias de treino")
  await expect(opcao(page, "Dias de treino", "Quarta-feira")).toBeChecked()
  await voltar(page)
  await expect(opcao(page, "Objetivo", "Manutenção")).toBeChecked()
  // Mudança não concluída também fica.
  await escolher(page, "Objetivo", "Bulk")
  await voltarDoAparelho(page)
  await noPasso(page, "Sobre você")
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Atleta")
  await expect(page.getByLabel("Peso (kg)", { exact: true })).toHaveValue("76,5")
  for (const titulo of ["Objetivo e atividade", "Dias de treino", "Como você treina", "Horários"]) {
    await continuar(page)
    await noPasso(page, titulo)
  }
  await expect(page.getByLabel("Acordar")).toHaveValue("05:30")
  await expect(page.getByLabel("Todos os dias de treino")).toHaveValue("18:00")
  await continuar(page)
  await expect(page.getByText("Bulk", { exact: true })).toBeVisible()
})

test("trocar de passo leva o foco ao título; o erro, ao primeiro campo", async ({ page }) => {
  await abrirOnboarding(page)
  await continuar(page)
  await expect(page.getByLabel("Nome", { exact: true })).toBeFocused()
  await responderVoce(page)
  await page.keyboard.press("Enter")
  await expect(page.getByRole("heading", { level: 1, name: "Objetivo e atividade" })).toBeFocused()
})

test("Sobre você: erros de cada campo, que somem ao corrigir", async ({ page }) => {
  await abrirOnboarding(page)
  await continuar(page)
  for (const erro of ["Informe seu nome.", "Selecione o sexo.", "Informe a idade.", "Informe o peso em kg.", "Informe a altura em cm."]) {
    await expect(page.getByText(erro)).toBeVisible()
  }
  await noPasso(page, "Sobre você")
  await page.getByLabel("Idade", { exact: true }).fill("30,5")
  await expect(page.getByText("Use um número inteiro.")).toBeVisible()
  await page.getByLabel("Peso (kg)", { exact: true }).fill("abc")
  await expect(page.getByText("Use apenas números.")).toBeVisible()
  await page.getByLabel("Altura (cm)", { exact: true }).fill("99")
  await expect(page.getByText("Valor fora da faixa (100–250).")).toBeVisible()
  await responderVoce(page)
  await expect(page.locator(".k-campo__erro, .k-escolha__erro")).toHaveCount(0)
  await continuar(page)
  await noPasso(page, "Objetivo e atividade")
})

test("Objetivo, Dias e Como você treina: sem resposta não continuam", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "objetivo")
  await continuar(page)
  await expect(page.getByText("Selecione o objetivo.")).toBeVisible()
  await expect(page.getByText("Selecione o nível de atividade.")).toBeVisible()
  await responderObjetivo(page)
  await continuar(page)
  await continuar(page)
  await expect(page.getByText("Marque os dias ou “Não vou treinar agora”.")).toBeVisible()
  await responderDias(page)
  await continuar(page)
  await expect(page.getByText("Casa sem equipamento")).toHaveCount(0)
  await continuar(page)
  await expect(page.getByText("Selecione a experiência.")).toBeVisible()
  await noPasso(page, "Como você treina")
})

test("menor de 14 anos: não continua, diz o motivo e nada é gravado", async ({ page }) => {
  await abrirOnboarding(page)
  await responderVoce(page, { idade: "13" })
  await continuar(page)
  await expect(page.getByText("O Kinetic gera planos a partir de 14 anos.")).toBeVisible()
  await noPasso(page, "Sobre você")
  expect(await gravacoes(page)).toBe(0)
})

test("menor de 18 anos: avisa na hora e na revisão, e o Plano é de Manutenção", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "objetivo", { idade: "16" })
  const naHora = page.getByText("Para menores de 18 anos, o plano usa Manutenção.")
  await responderObjetivo(page, { objetivo: "Bulk" })
  await expect(naHora).toHaveCount(0)
  await escolher(page, "Objetivo", "Cutting")
  await expect(naHora).toBeVisible()
  await continuar(page)
  await responderDias(page)
  await continuar(page)
  await escolher(page, "Experiência", "Avançado")
  await expect(page.getByText("Para menores de 18 anos, o plano usa até o nível intermediário.")).toBeVisible()
  await continuar(page)
  await continuar(page)
  await noPasso(page, "Revisão")
  await expect(page.getByText("O app não gera Cutting para menores de 18 anos.")).toBeVisible()
  await expect(page.getByText("Para menores de 18 anos, o app usa só exercícios dos níveis iniciante e intermediário.")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Meta diária · Manutenção" })).toBeVisible()
  await page.getByRole("button", { name: "Gerar plano" }).click()
  await abrirAba(page, "Perfil")
  await expect(page.locator(".perfil-tela__objetivo")).toHaveText("Manutenção")
})

test("zero dias: exige o gesto, pula 'Como você treina' e o horário do treino", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "horarios", { dias: [] })
  await expect(page.getByText("Passo 5 de 6")).toBeVisible()
  await expect(page.getByText("Horário do treino (opcional)")).toHaveCount(0)
  await voltar(page)
  await noPasso(page, "Dias de treino")
  await expect(opcao(page, "Sem treino", "Não vou treinar agora")).toBeChecked()
  await continuar(page)
  await continuar(page)
  await expect(page.getByText("Nenhum dia")).toBeVisible()
  await expect(page.getByRole("button", { name: "Editar Como você treina" })).toHaveCount(0)
  await page.getByRole("button", { name: "Gerar plano" }).click()
  await expect(nav(page).getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")
})

test("sete dias: aceito, com o aviso na revisão", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "revisao", {
    dias: ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"],
  })
  await expect(page.getByText("Você escolheu treinar todos os dias")).toBeVisible()
  await expect(page.getByRole("button", { name: "Gerar plano" })).toBeEnabled()
})

test("meta abaixo do piso: o aviso está na revisão", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "revisao", { idade: "40", peso: "50", objetivo: "Cutting", atividade: /^Sedentário/ })
  await expect(page.getByRole("heading", { name: "Avisos" })).toBeVisible()
  await expect(page.getByText(/1\.200 kcal/)).toBeVisible()
})

test("Horários: 12 horas acordado, treino fora do período e horário por dia", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "horarios")
  await expect(page.getByRole("heading", { name: "Horários das refeições" })).toBeVisible()
  await page.getByLabel("Dormir").fill("18:00")
  await expect(page.getByRole("heading", { name: "Horários das refeições" })).toHaveCount(0)
  await continuar(page)
  await expect(page.getByText("Deixe ao menos 12 horas entre acordar e dormir.")).toBeVisible()
  await page.getByLabel("Dormir").fill("23:00")
  await page.getByLabel("Todos os dias de treino").fill("03:00")
  await expect(page.getByText("Fora do período entre acordar (07:00) e dormir (23:00).")).toBeVisible()

  await escolher(page, "Horário por dia", "Varia por dia")
  await expect(page.getByLabel("Quarta-feira")).toHaveValue("03:00")
  await page.getByLabel("Segunda-feira").fill("18:30")
  await page.getByLabel("Sexta-feira").fill("")
  await expect(page.locator(".k-campo__erro")).toHaveCount(1)
  await continuar(page)
  await expect(page.getByLabel("Quarta-feira")).toBeFocused()
  await page.getByLabel("Quarta-feira").fill("07:00")
  await continuar(page)
  await expect(page.getByText("Seg 18:30 · Qua 07:00 · Sex não informado")).toBeVisible()
})

test("editar pela revisão volta a ela; sair de zero dias abre a pergunta que faltava", async ({ page }) => {
  await abrirOnboarding(page)
  await irAte(page, "revisao", { dias: [] })
  await page.getByRole("button", { name: "Editar Sobre você" }).click()
  await page.getByLabel("Peso (kg)", { exact: true }).fill("80")
  await continuar(page)
  await noPasso(page, "Revisão")
  await expect(page.getByText("80 kg")).toBeVisible()

  await page.getByRole("button", { name: "Editar Dias de treino" }).click()
  await escolher(page, "Dias de treino", "Terça-feira")
  await continuar(page)
  await noPasso(page, "Como você treina")
  await escolher(page, "Experiência", "Iniciante")
  await continuar(page)
  await noPasso(page, "Revisão")
  await expect(page.getByText("Iniciante")).toBeVisible()
  // O histórico não acumulou as edições: antes da revisão está "Horários".
  await voltarDoAparelho(page)
  await noPasso(page, "Horários")
})

test("um endereço adiantado, sem as respostas, abre o primeiro passo", async ({ page }) => {
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/onboarding?passo=revisao")}&plano=nenhum`)
  await noPasso(page, "Sobre você")
})

test("alvos de 44px e nada mais largo que a tela, em todos os passos", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await abrirOnboarding(page)
  const conferir = async (titulo: string) => {
    // Sem esperar a troca, a medida pega os elementos do passo que está saindo.
    await noPasso(page, titulo)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    // Só o que está na tela: o painel de importar, fechado, tem altura zero.
    const baixos = await page.locator(".k-passo :is(button, .k-escolha__opcao, .k-campo__input):visible").evaluateAll((els) =>
      els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => `${e.className} ${e.textContent}`))
    expect(baixos).toEqual([])
  }
  await conferir("Sobre você")
  await responderVoce(page)
  await continuar(page)
  await conferir("Objetivo e atividade")
  await responderObjetivo(page)
  await continuar(page)
  await conferir("Dias de treino")
  await responderDias(page)
  await continuar(page)
  await conferir("Como você treina")
  await escolher(page, "Experiência", "Intermediário")
  await continuar(page)
  await escolher(page, "Horário por dia", "Varia por dia")
  await conferir("Horários")
  await continuar(page)
  await conferir("Revisão")
})
