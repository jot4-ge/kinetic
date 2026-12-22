// Tema salvo aplicado na abertura, em qualquer tela — sem passar pelo Perfil.
// Antes, o tema só valia depois de montar useTheme, que só existe no Perfil:
// quem salvou Claro ou Escuro via o tema do sistema em /hoje.
//
// A preferência é gravada no localStorage do contexto de teste (novo e vazio a
// cada teste) por addInitScript, antes de qualquer script da página. Harness em
// memória: nenhum dado real. Nenhuma interação antes de conferir.
//
// "Antes da primeira pintura": um MutationObserver anota data-theme e o
// theme-color no instante em que o <body> entra no documento — depois do
// script de abertura (fim do <head>) e antes do React rodar.

import { test, expect, type Page } from "@playwright/test"

const CHAVE = "kinetic-tema"
const CLARO = { cor: "#F1F3F3", fundo: "rgb(241, 243, 243)" }
const ESCURO = { cor: "#07090C", fundo: "rgb(7, 9, 12)" }

interface Abertura {
  readonly tema: string | null
  readonly cor: string | null
}

async function prepararAbertura(page: Page, salvo: string | null, sistema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: sistema })
  await page.addInitScript(
    ({ chave, salvo }) => {
      if (salvo !== null) localStorage.setItem(chave, salvo)
      const w = window as { __temaNaAbertura?: Abertura }
      const observador = new MutationObserver(() => {
        if (!document.body || w.__temaNaAbertura) return
        w.__temaNaAbertura = {
          tema: document.documentElement.getAttribute("data-theme"),
          cor: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? null,
        }
        observador.disconnect()
      })
      observador.observe(document, { childList: true, subtree: true })
    },
    { chave: CHAVE, salvo },
  )
}

async function abrir(page: Page, rota: string, busca: string, seletor: string) {
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(seletor)
}

const estado = (page: Page) =>
  page.evaluate(() => ({
    abertura: (window as { __temaNaAbertura?: Abertura }).__temaNaAbertura ?? null,
    tema: document.documentElement.getAttribute("data-theme"),
    cor: document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? null,
    fundo: getComputedStyle(document.body).backgroundColor,
  }))

// O evento "change" do matchMedia é entregue no próximo frame (etapa de
// atualizar a renderização), não durante emulateMedia: espera dois frames antes
// de conferir — também nos casos em que nada deve mudar, para a conferência não
// passar só por ter chegado antes do evento.
async function trocarSistema(page: Page, esquema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: esquema })
  await page.evaluate(() => new Promise<void>((pronto) => requestAnimationFrame(() => requestAnimationFrame(() => pronto()))))
}

const TELAS = [
  { rota: "/hoje", busca: "hoje=treino", seletor: ".hoje-tela" },
  { rota: "/semana", busca: "hoje=treino&semana=atividades", seletor: ".semana-tela" },
  { rota: "/progresso", busca: "pesos=serie", seletor: ".progresso-tela" },
]

// Cada caso contraria o sistema, para o resultado não poder vir dele por acaso.
const CASOS = [
  { nome: "Claro salvo, sistema escuro", salvo: "light", sistema: "dark", tema: "light", esperado: CLARO },
  { nome: "Escuro salvo, sistema claro", salvo: "dark", sistema: "light", tema: "dark", esperado: ESCURO },
  { nome: "valor inválido salvo, sistema claro", salvo: "azul", sistema: "light", tema: null, esperado: CLARO },
  { nome: "valor inválido salvo, sistema escuro", salvo: "azul", sistema: "dark", tema: null, esperado: ESCURO },
] as const

for (const tela of TELAS) {
  for (const caso of CASOS) {
    test(`${tela.rota} abre com o tema certo — ${caso.nome}`, async ({ page }) => {
      await prepararAbertura(page, caso.salvo, caso.sistema)
      await abrir(page, tela.rota, tela.busca, tela.seletor)

      const r = await estado(page)
      expect(r.abertura).toEqual({ tema: caso.tema, cor: caso.esperado.cor })
      expect(r.tema).toBe(caso.tema)
      expect(r.cor).toBe(caso.esperado.cor)
      expect(r.fundo).toBe(caso.esperado.fundo)
    })
  }
}

// A escuta do tema do sistema vive no script de abertura: vale com o Perfil
// aberto (onde o hook está montado) e fora dele.
test.describe("troca do tema do sistema com o app aberto", () => {
  test("com Sistema, no Perfil, atualiza o theme-color na hora e mantém data-theme ausente", async ({ page }) => {
    await prepararAbertura(page, null, "dark")
    await abrir(page, "/perfil", "", ".perfil__titulo")
    expect(await estado(page)).toMatchObject({ tema: null, cor: ESCURO.cor, fundo: ESCURO.fundo })

    await trocarSistema(page, "light")
    expect(await estado(page)).toMatchObject({ tema: null, cor: CLARO.cor, fundo: CLARO.fundo })

    await trocarSistema(page, "dark")
    expect(await estado(page)).toMatchObject({ tema: null, cor: ESCURO.cor, fundo: ESCURO.fundo })
  })

  for (const caso of [
    { salvo: "light", tema: "light", esperado: CLARO, sistemas: ["dark", "light"] },
    { salvo: "dark", tema: "dark", esperado: ESCURO, sistemas: ["light", "dark"] },
  ] as const) {
    for (const rota of ["/perfil", "/hoje"]) {
      test(`com ${caso.salvo === "light" ? "Claro" : "Escuro"} salvo, em ${rota}, a troca do sistema não muda nada`, async ({ page }) => {
        await prepararAbertura(page, caso.salvo, caso.sistemas[0])
        await abrir(page, rota, rota === "/hoje" ? "hoje=treino" : "", rota === "/hoje" ? ".hoje-tela" : ".perfil__titulo")
        for (const sistema of caso.sistemas) {
          await trocarSistema(page, sistema)
          expect(await estado(page)).toMatchObject({ tema: caso.tema, cor: caso.esperado.cor, fundo: caso.esperado.fundo })
        }
      })
    }
  }
})
