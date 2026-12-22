// A antiga Histórico (fase 6b, ADR-0025): /historico redireciona para as
// Eras e /historico/:planoId para o Diário filtrado pela era. As capturas das
// duas visões antigas saíram com a tela (as das Eras estão em eras-visual e as
// do Diário em diario-visual); fica aqui a garantia do harness, que usa
// /historico como rota padrão, e os redirecionamentos.
//
// Este arquivo deliberadamente não importa nada de src/ nem do harness: o
// carregador do Playwright não passa pelo alias "@" do Vite. O id abaixo é o
// contrato com e2e/harness/semente.ts (ID_ERA_ATIVA).

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const ID_ERA_ATIVA = "fixture-plano-3"

async function abrir(page: Page, rota: string) {
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await esperarEstavel(page)
}

// A garantia central desta montagem, verificada em vez de prometida: rodar o
// harness não cria banco algum. Se alguém um dia trocar o adapter em memória
// por createIdbAdapter, ou importar um módulo que abra o banco na carga, este
// teste falha — a lição do ideias.md deixa de depender de disciplina.
test("harness não abre banco nenhum", async ({ page }) => {
  await abrir(page, "/historico")
  await expect(page.getByRole("heading", { name: "Eras", level: 1 })).toBeVisible()

  const bancos = await page.evaluate(async () => {
    const lista = await indexedDB.databases()
    return lista.map((b) => b.name ?? "(sem nome)")
  })
  expect(bancos).toEqual([])

  // localStorage também intocado — o app real guarda a preferência de tema ali,
  // e o harness emula prefers-color-scheme justamente para não escrever nada.
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})

test("/historico abre as Eras; a barra acende Perfil", async ({ page }) => {
  await abrir(page, "/historico")
  await expect(page.getByRole("heading", { name: "Eras", level: 1 })).toBeVisible()
  await expect(page.locator(".eras .k-marco")).toHaveCount(3)
  await expect(page.getByRole("navigation", { name: "Principal" }).locator("[aria-current='page']")).toHaveText("Perfil")
})

test("/historico/:planoId abre o Diário filtrado pela era", async ({ page }) => {
  await abrir(page, `/historico/${ID_ERA_ATIVA}`)
  await expect(page.getByRole("heading", { name: "Diário", level: 1 })).toBeVisible()
  await expect(page.locator(".diario__era").first()).toContainText("Era 3")
  await expect(page.getByRole("link", { name: "Ver tudo" })).toBeVisible()
})
