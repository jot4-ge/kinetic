// Os passos do primeiro uso (ADR-0033), como a pessoa os responde. Harness em memória,
// pessoa fictícia ("Atleta").

import { expect, type Page } from "@playwright/test"

export const QUARTA_15H = new Date("2026-07-29T15:00:00")

export async function abrirOnboarding(page: Page, busca = "plano=nenhum") {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/onboarding")}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

export const noPasso = (page: Page, titulo: string) => expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible()
export const continuar = (page: Page) => page.getByRole("button", { name: "Continuar" }).click()
export const voltar = (page: Page) => page.getByRole("button", { name: "Voltar" }).click()
/** O voltar do aparelho (o harness usa MemoryRouter). */
export const voltarDoAparelho = (page: Page) => page.evaluate(() => (window as unknown as { __voltar: () => void }).__voltar())

// O controle nativo fica transparente sobre o chip.
export const escolher = (page: Page, grupo: string, opcao: string | RegExp) =>
  page.getByRole("group", { name: grupo, exact: true }).getByLabel(opcao, typeof opcao === "string" ? { exact: true } : {}).click({ force: true })
export const opcao = (page: Page, grupo: string, nome: string | RegExp) =>
  page.getByRole("group", { name: grupo, exact: true }).getByLabel(nome, typeof nome === "string" ? { exact: true } : {})

export interface Respostas {
  idade?: string
  peso?: string
  objetivo?: string
  atividade?: RegExp
  /** Vazia = "Não vou treinar agora". */
  dias?: readonly string[]
  experiencia?: string
  horarioTreino?: string
}

export async function responderVoce(page: Page, { idade = "30", peso = "76,5" }: Respostas = {}) {
  await page.getByLabel("Nome", { exact: true }).fill("Atleta")
  await escolher(page, "Sexo", "Feminino")
  await page.getByLabel("Idade", { exact: true }).fill(idade)
  await page.getByLabel("Peso (kg)", { exact: true }).fill(peso)
  await page.getByLabel("Altura (cm)", { exact: true }).fill("165")
}

export async function responderObjetivo(page: Page, { objetivo = "Manutenção", atividade = /^Moderadamente ativo/ }: Respostas = {}) {
  await escolher(page, "Objetivo", objetivo)
  await escolher(page, "Nível de atividade", atividade)
}

export async function responderDias(page: Page, { dias = ["Segunda-feira", "Quarta-feira", "Sexta-feira"] }: Respostas = {}) {
  if (dias.length === 0) await escolher(page, "Sem treino", "Não vou treinar agora")
  for (const dia of dias) await escolher(page, "Dias de treino", dia)
}

type Parada = "objetivo" | "dias" | "treino" | "horarios" | "revisao"

/** Responde do primeiro passo até `parada`, que fica aberto e sem resposta. */
export async function irAte(page: Page, parada: Parada, r: Respostas = {}) {
  await noPasso(page, "Sobre você")
  await responderVoce(page, r)
  await continuar(page)
  await noPasso(page, "Objetivo e atividade")
  if (parada === "objetivo") return
  await responderObjetivo(page, r)
  await continuar(page)
  await noPasso(page, "Dias de treino")
  if (parada === "dias") return
  await responderDias(page, r)
  await continuar(page)
  if (r.dias?.length !== 0) {
    await noPasso(page, "Como você treina")
    if (parada === "treino") return
    await escolher(page, "Experiência", r.experiencia ?? "Intermediário")
    await continuar(page)
  }
  await noPasso(page, "Horários")
  if (parada === "horarios") return
  if (r.horarioTreino) await page.getByLabel("Todos os dias de treino").fill(r.horarioTreino)
  await continuar(page)
  await noPasso(page, "Revisão")
}
