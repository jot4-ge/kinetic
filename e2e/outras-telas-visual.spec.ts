// Capturas das telas ainda não migradas (Calendário mensal) e de um dia
// passado, nos dois temas e nos dois tamanhos —
// evidência de que cada fase da remodelagem (ADR-0022) só trocou o shell nelas.
// Fase 4: a Semana tem spec própria (semana-visual); o Calendário continua em
// /calendario ("Ver mês"); o dia passado já é a tela v2 (DiaTela).
// Fase 5: o Progresso saiu daqui para spec própria (progresso-visual).
// Fase 6a: o Perfil também (perfil-visual).
// Fase 6b: o Calendário virou v2 (a captura "semana" segue aqui, para o antes
// e depois; as do Calendário v2 com a jornada de duas eras estão em
// calendario-visual). O Histórico saiu de uso (/historico redireciona para as Eras, com
// spec própria: eras-visual; a era vira o Diário filtrado: diario-visual).
// Os nomes "semana" e "dia-passado" são mantidos para comparar com a rodada
// "antes" da fase 4, quando /calendario era o destino Semana.
//
// CAPTURA_FASE=antes|depois escolhe a pasta (padrão: depois), para comparar as
// duas rodadas lado a lado. Relógio fixo: o Calendário lê o dia real, e a
// comparação só vale se as duas rodadas virem o mesmo "hoje".

import { test, expect, type Page } from "@playwright/test"
import { esperarEstavel } from "./util/esperar-estavel"

const HOJE_FIXO = new Date("2026-07-29T12:00:00")
// O projeto e2e não carrega os tipos do Node; só esta leitura precisa deles.
declare const process: { env: Record<string, string | undefined> }
const FASE = process.env.CAPTURA_FASE ?? "depois"

const TELAS = [
  { nome: "semana", rota: "/calendario", pronto: ".calendario-v2__grade" }, // calendário mensal (v2 desde a fase 6b)
  { nome: "dia-passado", rota: "/dia/2026-07-20", pronto: ".dia-tela" },
] as const

const TEMAS = ["light", "dark"] as const

async function abrir(page: Page, rota: string, pronto: string, tema: "light" | "dark") {
  await page.emulateMedia({ colorScheme: tema })
  await page.clock.setFixedTime(HOJE_FIXO)
  // Parâmetros de cenário vão para o harness, não para a rota.
  const [caminho, busca] = rota.split("?")
  const extra = busca ? `&${busca}` : ""
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(caminho)}${extra}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
  await page.waitForSelector(pronto)
  await esperarEstavel(page)
}

for (const tela of TELAS) {
  for (const tema of TEMAS) {
    test(`${tela.nome} — ${tema}`, async ({ page }, testInfo) => {
      await abrir(page, tela.rota, tela.pronto, tema)
      await expect(page.locator(tela.pronto).first()).toBeVisible()
      await esperarEstavel(page, { rolagemEsperada: { y: 0 } })
      await page.screenshot({
        path: `e2e/capturas/outras-telas/${FASE}/${tela.nome}-${tema}-${testInfo.project.name}.png`,
        fullPage: true,
      })
    })
  }
}
