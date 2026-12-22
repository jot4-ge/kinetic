// Testes do helper esperarEstavel em páginas mínimas (page.setContent), sem o
// harness: sem animação, transição, animação recém-disparada, relógio fixo,
// animação infinita (que tem de falhar com mensagem clara), rolagem suave,
// posição de rolagem esperada e rolagem que não para.

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./esperar-estavel"

const ESTILO = `
  <style>
    .caixa { width: 10px; height: 10px; background: #000; transition: width 300ms linear; }
    .caixa.larga { width: 200px; }
    @keyframes surge { from { opacity: 0; } to { opacity: 1; } }
    .surge { animation: surge 300ms linear both; }
    @keyframes gira { to { transform: rotate(360deg); } }
    .giro { width: 10px; height: 10px; animation: gira 1s linear infinite; }
  </style>
`

async function montar(page: Page, corpo: string) {
  await page.setContent(`<!DOCTYPE html><html><head>${ESTILO}</head><body>${corpo}</body></html>`)
}

const larguraDaCaixa = (page: Page) => page.locator(".caixa").evaluate((el) => getComputedStyle(el).width)

// Sem limite curto aqui: o primeiro frame de uma página recém-aberta pode
// demorar sob carga, e o teste não deve depender de tempo.
test("sem animação: volta sem erro", async ({ page }) => {
  await montar(page, `<div class="caixa"></div>`)
  await esperarEstavel(page)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test("transição CSS: espera terminar e o estilo final já está aplicado", async ({ page }) => {
  await montar(page, `<div class="caixa"></div>`)
  await page.locator(".caixa").evaluate((el) => {
    el.getBoundingClientRect() // fixa o estilo inicial antes de mudar
    el.classList.add("larga")
  })
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0)
  await esperarEstavel(page)
  expect(await larguraDaCaixa(page)).toBe("200px")
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test("animação disparada no mesmo instante da chamada também é esperada", async ({ page }) => {
  await montar(page, `<div class="alvo">x</div>`)
  // Dispara e chama o helper sem esperar nada entre os dois.
  await page.locator(".alvo").evaluate((el) => el.classList.add("surge"))
  await esperarEstavel(page)
  const estados = await page.evaluate(() => document.getAnimations().map((a) => a.playState))
  expect(estados.every((s) => s === "finished")).toBe(true)
  expect(await page.locator(".alvo").evaluate((el) => getComputedStyle(el).opacity)).toBe("1")
})

test("com o relógio fixo dos specs (clock.setFixedTime), a transição ainda termina", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-07-29T15:00:00"))
  await montar(page, `<div class="caixa"></div>`)
  await page.locator(".caixa").evaluate((el) => {
    el.getBoundingClientRect()
    el.classList.add("larga")
  })
  await esperarEstavel(page)
  expect(await larguraDaCaixa(page)).toBe("200px")
})

test("animação infinita: falha no limite e diz qual animação e em que elemento", async ({ page }) => {
  await montar(page, `<div class="giro"></div>`)
  await expect(esperarEstavel(page, { limiteMs: 300 })).rejects.toThrow(
    'esperarEstavel: 1 animação ainda rodando após 300 ms — CSSAnimation "gira" em div.giro',
  )
})

// Página alta com rolagem suave no html, como o app (theme.css).
async function montarAlta(page: Page) {
  await page.setContent(
    `<!DOCTYPE html><html style="scroll-behavior: smooth"><body style="margin:0"><div style="height:6000px"></div></body></html>`,
  )
}

test("rolagem suave em andamento: espera chegar ao destino", async ({ page }) => {
  await montarAlta(page)
  await page.evaluate(() => window.scrollTo(0, 2000))
  // A rolagem suave anda por vários frames e não aparece em getAnimations().
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await esperarEstavel(page, { rolagemEsperada: { y: 2000 } })
  expect(await page.evaluate(() => window.scrollY)).toBe(2000)
})

test("posição esperada: passa quando bate e falha dizendo onde a página está", async ({ page }) => {
  await montarAlta(page)
  await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }))
  await expect(esperarEstavel(page, { rolagemEsperada: { y: 0 } })).rejects.toThrow(
    "esperarEstavel: rolagem em x=0, y=500; esperada x=0, y=0",
  )
})

test("rolagem que nunca para: falha no limite com a última posição", async ({ page }) => {
  await montarAlta(page)
  await page.evaluate(() => {
    const passo = () => {
      window.scrollBy({ top: 1, behavior: "instant" })
      requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  })
  await expect(esperarEstavel(page, { limiteMs: 300 })).rejects.toThrow(
    /^esperarEstavel: a rolagem não parou em 300 ms \(última posição x=0, y=\d+\)$/,
  )
})
