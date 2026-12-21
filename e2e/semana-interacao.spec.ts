// Interação da tela Semana (fase 4) e de /dia/:data no harness em memória:
// adicionar, editar e remover Atividade livre; escolher dia (faixa no celular,
// cartões no PC); horário do treino (Rotina); editar um dia passado.
// Quarta 29/07/2026 às 15:00. Cenário "atividades": Corrida na segunda (27),
// Remo hoje (06:30), Caminhada na sexta (31), Jiu-jítsu no domingo (2/8).

import { test, expect, type Page } from "@playwright/test"

const QUARTA_15H = new Date("2026-07-29T15:00:00")

async function abrir(page: Page, rota = "/semana", semana = "") {
  await page.clock.setFixedTime(QUARTA_15H)
  const extra = semana ? `&semana=${semana}` : ""
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&hoje=treino${extra}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

const painel = (page: Page) => page.locator("dialog[open]")
const listaDoDia = (page: Page) => page.locator(".semana-tela__dia")
// Faixa no celular, cartões de dia no PC: os dois são botões com aria-pressed,
// um por dia, de domingo a sábado; só um dos conjuntos aparece.
const dias = (page: Page) => page.locator("button[aria-pressed]:visible")

test("adicionar atividade pelo dia: aparece na lista, em ordem de horário", async ({ page }) => {
  await abrir(page)
  await page.waitForSelector(".semana-tela")
  await listaDoDia(page).getByRole("button", { name: "Adicionar atividade" }).click()

  await expect(painel(page)).toBeVisible()
  await expect(painel(page).getByRole("heading", { name: "Adicionar atividade" })).toBeVisible()
  await expect(painel(page).getByText("Aparece na Semana e não altera o seu Plano nem as metas")).toBeVisible()

  await painel(page).getByRole("radio", { name: "Corrida" }).check()
  await painel(page).getByLabel("Hora").fill("07:00")
  await painel(page).getByLabel("Duração (min)").fill("30")
  await painel(page).getByRole("button", { name: "Adicionar à semana" }).click()

  await expect(painel(page)).toHaveCount(0)
  const livre = listaDoDia(page).locator(".semana-tela__item--livre")
  await expect(livre).toHaveCount(1)
  await expect(livre).toContainText("Corrida")
  // 07:00 vem antes das refeições da tarde: o item fica antes do almoço.
  const textos = await listaDoDia(page).locator(".semana-tela__itens > li").allTextContents()
  expect(textos.findIndex((t) => t.includes("Corrida"))).toBeLessThan(textos.findIndex((t) => t.includes("Almoço")))
})

test("Outra exige nome; tipo é obrigatório", async ({ page }) => {
  await abrir(page)
  await page.waitForSelector(".semana-tela")
  await listaDoDia(page).getByRole("button", { name: "Adicionar atividade" }).click()
  await painel(page).getByLabel("Hora").fill("08:00")
  await painel(page).getByRole("button", { name: "Adicionar à semana" }).click()
  await expect(painel(page)).toBeVisible()
  await expect(painel(page).getByRole("group", { name: "Tipo de atividade" })).toHaveAccessibleDescription(/.+/)

  await painel(page).getByRole("radio", { name: "Outra" }).check()
  const nome = painel(page).getByLabel("Nome da atividade")
  await expect(nome).toBeVisible()
  await painel(page).getByRole("button", { name: "Adicionar à semana" }).click()
  await expect(painel(page)).toBeVisible()
  await expect(nome).toHaveAttribute("aria-invalid", "true")

  await nome.fill("Remo")
  await painel(page).getByRole("button", { name: "Adicionar à semana" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(listaDoDia(page).locator(".semana-tela__item--livre")).toContainText("Remo")
})

test("editar e remover (dois toques) uma atividade livre", async ({ page }) => {
  await abrir(page, "/semana", "atividades")
  await page.waitForSelector(".semana-tela")
  const remo = listaDoDia(page).locator(".semana-tela__item--livre", { hasText: "Remo" })
  await expect(remo).toContainText("45 min")

  await remo.click()
  await expect(painel(page).getByRole("heading", { name: "Editar atividade" })).toBeVisible()
  await painel(page).getByLabel("Duração (min)").fill("50")
  await painel(page).getByRole("button", { name: "Salvar" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(remo).toContainText("50 min")

  await remo.click()
  const remover = painel(page).getByRole("button", { name: "Remover atividade" })
  await remover.click()
  await expect(painel(page).getByRole("button", { name: "Toque de novo para remover" })).toBeVisible()
  await expect(painel(page)).toBeVisible()
  await painel(page).getByRole("button", { name: "Toque de novo para remover" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(listaDoDia(page).locator(".semana-tela__item--livre")).toHaveCount(0)
})

test("escolher um dia: passado leva a Editar dia, futuro é prévia", async ({ page }) => {
  await abrir(page, "/semana", "atividades")
  await page.waitForSelector(".semana-tela")
  await expect(dias(page)).toHaveCount(7)
  await expect(dias(page).nth(3)).toHaveAttribute("aria-pressed", "true")
  await expect(dias(page).nth(3)).toHaveAccessibleName(/^quarta-feira, 29 de jul, hoje/i)
  await expect(listaDoDia(page).getByRole("link", { name: "Abrir Hoje" })).toBeVisible()

  // Sexta (31): futura, com Caminhada.
  await dias(page).nth(5).click()
  await expect(dias(page).nth(5)).toHaveAttribute("aria-pressed", "true")
  await expect(dias(page).nth(3)).toHaveAttribute("aria-pressed", "false")
  await expect(listaDoDia(page).getByText("Prévia")).toBeVisible()
  await expect(listaDoDia(page)).toContainText("Caminhada")
  await expect(listaDoDia(page).getByRole("link")).toHaveCount(0)

  // Segunda (27): passada → Editar dia abre /dia/2026-07-27.
  await dias(page).nth(1).click()
  await listaDoDia(page).getByRole("link", { name: "Editar dia" }).click()
  await expect(page.locator(".dia-tela")).toBeVisible()
  await expect(page.locator(".dia-tela")).toContainText("Corrida")
})

test("horário do treino: abre pelo Próximos dias e vale para o dia da semana", async ({ page }) => {
  await abrir(page)
  await page.waitForSelector(".semana-tela")
  const proximos = page.locator(".semana-tela__proximos")
  const quinta = proximos.locator("button.semana-tela__proximo", { hasText: "Treino" }).first()
  await quinta.click()

  await expect(painel(page).getByRole("heading", { name: "Horário do treino" })).toBeVisible()
  await expect(painel(page).getByText(/^Vale para todas as .+-feiras\. Não altera o seu Plano\.$/)).toBeVisible()
  await expect(painel(page).getByLabel("Hora")).toHaveValue("")
  await painel(page).getByLabel("Hora").fill("19:00")
  await painel(page).getByLabel("Duração (min)").fill("45")
  await painel(page).getByRole("button", { name: "Salvar" }).click()

  await expect(painel(page)).toHaveCount(0)
  await expect(quinta).toContainText("19:00")

  // Reabrir mostra o salvo.
  await quinta.click()
  await expect(painel(page).getByLabel("Hora")).toHaveValue("19:00")
  await expect(painel(page).getByLabel("Duração (min)")).toHaveValue("45")
  await page.keyboard.press("Escape")
  await expect(painel(page)).toHaveCount(0)
  await expect(quinta).toBeFocused()
})

test("/dia/:data: editar um dia passado e voltar para a Semana", async ({ page }) => {
  await abrir(page, "/dia/2026-07-27", "atividades")
  await page.waitForSelector(".dia-tela")
  await expect(page.locator(".dia-tela")).toContainText("Como foi o dia")
  // Sem refeição de "agora", sem sequência e sem "Esta semana" num dia passado.
  await expect(page.locator(".hoje-tela__agora")).toHaveCount(0)
  await expect(page.getByText("Esta semana")).toHaveCount(0)

  const resumo = page.locator(".hoje-tela__resumo")
  const antes = await resumo.locator(".hoje-tela__pilar").first().textContent()
  await page.getByRole("button", { name: "Adicionar 250 ml de água" }).click()
  await expect(resumo.locator(".hoje-tela__pilar").first()).not.toHaveText(antes!)

  await page.getByRole("link", { name: "Voltar para a Semana" }).click()
  await expect(page.locator(".semana-tela")).toBeVisible()
})

test("/dia/:data com data futura vai para a Semana", async ({ page }) => {
  await abrir(page, "/dia/2026-07-31")
  await expect(page.locator(".semana-tela")).toBeVisible()
})

test("alvos de toque da Semana e do painel têm pelo menos 44px", async ({ page }) => {
  await abrir(page, "/semana", "atividades")
  await page.waitForSelector(".semana-tela")
  const medir = async () =>
    page
      .locator(".semana-tela button:visible, .semana-tela a:visible, dialog[open] button:visible, dialog[open] input:visible")
      .evaluateAll((els) =>
        els
          .map((el) => {
            const r = (el.closest("label") ?? el).getBoundingClientRect()
            return { nome: el.getAttribute("aria-label") ?? el.textContent?.trim() ?? el.tagName, w: r.width, h: r.height }
          })
          .filter((m) => m.h < 44 || m.w < 44),
      )
  expect(await medir()).toEqual([])
  await listaDoDia(page).getByRole("button", { name: "Adicionar atividade" }).click()
  await expect(painel(page)).toBeVisible()
  // O painel abre com translateY: no meio da animação o retângulo dos campos
  // mede 43,99997px. Mede-se o layout final, depois que a animação termina.
  await painel(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  expect(await medir()).toEqual([])
})

// Marca de desvio nos cartões (PC) e na faixa (celular): só aparece quando a kcal
// do dia sai de ±3% da meta, com o rótulo por extenso no aria-label do botão.
test("dia fora da tolerância mostra o desvio; dia que fecha a meta não mostra nada", async ({ page }) => {
  await abrir(page)
  await page.waitForSelector(".semana-tela")

  // Bulk (meta 3.357): só o fim de semana fica fora (3.053, −9%; a Refeição
  // Livre não escala e o resto bate o fator 1,5). Terça e sexta fecham a meta
  // desde a curadoria do Banco (issue revisao-macros-banco).
  for (const [nome, marca, rotulo] of [
    [/^sábado, 1/i, "−9%", "cardápio 9% abaixo da meta"],
  ] as const) {
    const botao = dias(page).and(page.getByRole("button", { name: nome }))
    await expect(botao).toHaveAccessibleName(new RegExp(rotulo))
    await expect(botao.locator(".k-etiqueta")).toHaveText(marca)
  }

  // Segunda a sexta fecham a meta: nenhuma marca, nenhuma menção no rótulo.
  for (const nome of [
    /^segunda-feira, 27/i, /^terça-feira, 28/i, /^quarta-feira, 29/i, /^quinta-feira, 30/i, /^sexta-feira, 31/i,
  ]) {
    const botao = dias(page).and(page.getByRole("button", { name: nome }))
    await expect(botao).not.toHaveAccessibleName(/da meta/)
    await expect(botao.locator(".k-etiqueta")).toHaveCount(0)
  }
})

test("Cutting fecha a meta em todos os dias: nenhuma marca de desvio", async ({ page }) => {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent("/semana")}&hoje=treino&objetivo=cutting`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(".semana-tela")
  await expect(dias(page)).toHaveCount(7)
  await expect(dias(page).locator(".k-etiqueta")).toHaveCount(0)
  for (const botao of await dias(page).all()) await expect(botao).not.toHaveAccessibleName(/da meta/)
})

