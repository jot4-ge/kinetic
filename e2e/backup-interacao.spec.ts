// Backup (ADR-0026) no harness em memória: exportar (download e menu de
// compartilhar), importar o arquivo fictício (resumo, confirmação, as telas
// refletem os dados), cancelar, arquivos inválidos, versão mais nova,
// "Restaurar de um backup" no onboarding e acessibilidade do painel.
//
// Nada aqui abre o IndexedDB: o harness grava em Maps. O arquivo de exemplo é
// fictício (usuário "Atleta"): e2e/fixtures/backup-atleta.json.
// Quarta 29/07/2026 às 15:00, o mesmo relógio das outras telas.

import { test, expect, type Page } from "@playwright/test"

const QUARTA_15H = new Date("2026-07-29T15:00:00")
// Caminho relativo à raiz do projeto (onde o Playwright roda) e a URL no dev server.
const ARQUIVO_ATLETA = "e2e/fixtures/backup-atleta.json"
const URL_ATLETA = "/e2e/fixtures/backup-atleta.json"

// O texto do arquivo fictício, para os testes que o alteram (versão, campos).
async function textoAtleta(page: Page): Promise<string> {
  return (await page.request.get(URL_ATLETA)).text()
}

async function abrir(page: Page, rota = "/perfil", busca = "pesos=serie&semana=atividades") {
  await page.clock.setFixedTime(QUARTA_15H)
  await page.goto(`/e2e/harness/index.html?rota=${encodeURIComponent(rota)}&${busca}`)
  await page.waitForSelector("html[data-harness-pronto='sim']")
}

// Sem menu de compartilhar: o caminho do PC (e do Android, que recusa JSON).
async function semCompartilhar(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true })
  })
}

const cartao = (page: Page) => page.locator(".seus-dados")
const painel = (page: Page) => page.locator("dialog[open]")
const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" })

// Como a pessoa faz: toca no botão e escolhe o arquivo no seletor do sistema.
async function escolherArquivo(page: Page, caminho = ARQUIVO_ATLETA) {
  const botao = page.getByRole("button", { name: /^(Importar backup|Restaurar de um backup)$/ })
  const [seletor] = await Promise.all([page.waitForEvent("filechooser"), botao.click()])
  await seletor.setFiles(caminho)
}

// Um arquivo montado no teste (inválido, alterado): entregue ao seletor como o
// sistema faria, pelo evento change do input.
async function escolherTexto(page: Page, texto: string, nome = "backup.json") {
  await page.locator("input[type=file]").evaluate(
    (input: HTMLInputElement, [t, n]) => {
      const dt = new DataTransfer()
      dt.items.add(new File([t], n, { type: "application/json" }))
      input.files = dt.files
      input.dispatchEvent(new Event("change", { bubbles: true }))
    },
    [texto, nome] as const,
  )
}

// O que o app entregou ao download: guarda o texto do Blob ao criar a URL.
async function guardarDownloads(page: Page) {
  await page.addInitScript(() => {
    const original = URL.createObjectURL.bind(URL)
    const w = window as unknown as { __baixado: Promise<string> | null }
    w.__baixado = null
    URL.createObjectURL = (obj: Blob | MediaSource) => {
      if (obj instanceof Blob) w.__baixado = obj.text()
      return original(obj)
    }
  })
}

test("o cartão 'Seus dados' fica entre Aparência e a lista, com o aviso de dados pessoais", async ({ page }) => {
  await abrir(page)
  const c = cartao(page)
  await expect(c.getByRole("heading", { name: "Seus dados", level: 2 })).toBeVisible()
  await expect(c).toContainText("Tem dados pessoais: guarde em lugar seguro.")
  await expect(c.getByRole("button", { name: "Exportar backup" })).toBeVisible()
  await expect(c.getByRole("button", { name: "Importar backup" })).toBeVisible()
  // A ordem na coluna: Aparência → Seus dados → Eras/Calendário/Diário.
  const ordem = await page.locator(".perfil-tela__coluna").nth(1).locator(":scope > *").evaluateAll((els) =>
    els.map((e) => e.className),
  )
  expect(ordem.findIndex((c) => c.includes("perfil-tela__aparencia"))).toBe(ordem.findIndex((c) => c.includes("seus-dados")) - 1)
  // O seletor de arquivo é oculto e fora da ordem de Tab: o botão o abre.
  await expect(page.locator(".seus-dados input[type=file]")).toHaveAttribute("accept", "application/json,.json")
})

test("exportar baixa kinetic-backup-AAAA-MM-DD.json com os dados do harness", async ({ page }) => {
  await semCompartilhar(page)
  await guardarDownloads(page)
  await abrir(page)
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    cartao(page).getByRole("button", { name: "Exportar backup" }).click(),
  ])
  expect(download.suggestedFilename()).toBe("kinetic-backup-2026-07-29.json")
  await expect(cartao(page).getByText("Backup salvo: kinetic-backup-2026-07-29.json.")).toBeVisible()

  const texto = await page.evaluate(() => (window as unknown as { __baixado: Promise<string> }).__baixado)
  const arquivo = JSON.parse(texto)
  expect(arquivo).toMatchObject({ formato: "kinetic-backup", versao_formato: 1, db_version: 3 })
  expect(arquivo.versao_app).toMatch(/^\d+\.\d+\.\d+/)
  expect(new Date(arquivo.exportado_em).getTime()).toBe(QUARTA_15H.getTime())
  expect(arquivo.dados.usuario).toMatchObject({ id: "usuario-local", nome: "Atleta" })
  // O harness desta busca: 3 Eras, a Rotina e as atividades da Semana.
  expect(arquivo.dados.planos).toHaveLength(3)
  expect(arquivo.dados.planos.filter((p: { vigencia: { status: string } }) => p.vigencia.status === "ativo")).toHaveLength(1)
  expect(arquivo.dados.usuario.rotina_treino.treinos.length).toBeGreaterThan(0)
  expect(arquivo.dados.atividades.length).toBeGreaterThan(0)
  expect(arquivo.dados.pesos.length).toBeGreaterThan(0)
  // Legado preservado como está (ADR-0026): jj_realizado nos registros.
  expect(arquivo.dados.registros.some((r: { jj_realizado: unknown }) => r.jj_realizado === true)).toBe(true)
  // Nenhum dado estático: o banco de exercícios não vai.
  expect(Object.keys(arquivo.dados).sort()).toEqual(["atividades", "pesos", "planos", "registros", "usuario"])

  // E o próprio arquivo volta: o resumo dele bate com os dados atuais.
  await escolherArquivo(page, await download.path())
  const conteudo = await painel(page).locator("dt:text('Conteúdo') + dd").innerText()
  await expect(painel(page).locator(".backup-painel__aviso")).toContainText(`(${conteudo})`)
  await painel(page).getByRole("button", { name: "Cancelar" }).click()
})

test("exportar no celular com menu de compartilhar: entrega o arquivo ao sistema", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "menu de compartilhar só em aparelho de toque")
  await page.addInitScript(() => {
    const w = window as unknown as { __compartilhado: { nome: string; tipo: string; tamanho: number } | null }
    w.__compartilhado = null
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true })
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async ({ files }: { files: File[] }) => {
        w.__compartilhado = { nome: files[0].name, tipo: files[0].type, tamanho: files[0].size }
      },
    })
  })
  await abrir(page)
  await cartao(page).getByRole("button", { name: "Exportar backup" }).click()
  await expect(cartao(page).getByText("Backup pronto: kinetic-backup-2026-07-29.json.")).toBeVisible()
  const compartilhado = await page.evaluate(() => (window as unknown as { __compartilhado: unknown }).__compartilhado)
  expect(compartilhado).toMatchObject({ nome: "kinetic-backup-2026-07-29.json", tipo: "application/json" })
})

test("importar o arquivo fictício: resumo, confirmação e as telas refletem os dados", async ({ page }) => {
  await abrir(page)
  // Antes: o harness (Bulk, 3 Eras).
  await expect(page.getByText("Atleta · Bulk")).toBeVisible()
  await expect(page.getByRole("link", { name: /^Eras/ })).toContainText("3 planos")

  await escolherArquivo(page)
  const p = painel(page)
  await expect(p.getByRole("heading", { name: "Importar backup" })).toBeVisible()
  await expect(p).toContainText(/28 jul 2026, \d\d:\d\d · Kinetic 1\.0\.0/)
  await expect(p).toContainText("Atleta")
  await expect(p).toContainText("2 planos · 10 registros · 5 pesos · 2 atividades")
  await expect(p).toContainText("de 2 mar 2026 a 28 jul 2026")
  await expect(p.locator(".backup-painel__aviso")).toContainText("Seus dados atuais serão substituídos")
  await expect(p.locator(".backup-painel__aviso")).toContainText("3 planos")
  await expect(p.locator(".backup-painel__aviso")).toContainText("Não dá para desfazer.")
  await expect(p.getByRole("button", { name: "Baixar backup dos dados atuais" })).toBeVisible()

  await p.getByRole("button", { name: "Substituir meus dados" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(cartao(page).getByText("Dados importados: 2 planos · 10 registros · 5 pesos · 2 atividades.")).toBeVisible()

  // Perfil relido: a era ativa do arquivo (Cutting, Era 2) e as 2 Eras.
  // (No celular o Hero já está compacto, sem o subtítulo: o cartão diz o objetivo.)
  await expect(page.locator(".k-cartao").filter({ hasText: "Plano atual" })).toContainText("Era 2")
  await expect(page.locator(".k-cartao").filter({ hasText: "Plano atual" })).toContainText("Cutting")
  await expect(page.getByRole("link", { name: /^Eras/ })).toContainText("2 planos · desde 2 mar")

  // Hoje: a semana do arquivo (27 e 28/7 com todas as refeições seguidas).
  await nav(page).getByRole("link", { name: "Hoje" }).click()
  await expect(page.getByRole("img", { name: /27 100%; 28 100%; 29 0%/ })).toBeVisible()
  await expect(page.getByText("2 dias seguidos").filter({ visible: true }).first()).toBeVisible()

  // Semana: terça (28/7) com o treino feito e o Jiu-Jitsu do arquivo.
  await nav(page).getByRole("link", { name: "Semana" }).click()
  await expect(page.getByRole("button", { name: /^terça-feira, 28 de jul, treino feito, 1 atividade livre/ })).toBeVisible()

  // Progresso: o peso mais recente do arquivo (27/7, 78,9 kg).
  await nav(page).getByRole("link", { name: "Progresso" }).click()
  await expect(page.getByText("78,9").first()).toBeVisible()
})

test("importar um arquivo com dois Registros na mesma data (duas abas): os dois entram e voltam na exportação", async ({ page }) => {
  await semCompartilhar(page)
  await guardarDownloads(page)
  await abrir(page)
  const comDois = JSON.parse(await textoAtleta(page))
  const original = comDois.dados.registros.find((r: { data: string }) => r.data === "2026-07-28")
  comDois.dados.registros.push({ ...original, id: "registro-da-outra-aba", agua_consumida_ml: 250 })
  await escolherTexto(page, JSON.stringify(comDois))

  const p = painel(page)
  await expect(p).toContainText("2 planos · 11 registros · 5 pesos · 2 atividades")
  await p.getByRole("button", { name: "Substituir meus dados" }).click()
  await expect(cartao(page).getByText("Dados importados: 2 planos · 11 registros · 5 pesos · 2 atividades.")).toBeVisible()

  // Exportar de novo devolve o mesmo conteúdo, com os dois Registros.
  await Promise.all([
    page.waitForEvent("download"),
    cartao(page).getByRole("button", { name: "Exportar backup" }).click(),
  ])
  const texto = await page.evaluate(() => (window as unknown as { __baixado: Promise<string> }).__baixado)
  expect(JSON.parse(texto).dados).toEqual(comDois.dados)
})

test("banco corrompido: exportar avisa e não entrega o arquivo", async ({ page }) => {
  await semCompartilhar(page)
  await guardarDownloads(page)
  let downloads = 0
  page.on("download", () => downloads++)
  await abrir(page, "/perfil", "pesos=serie&semana=atividades&banco=corrompido")
  const aviso = "Backup não gerado: há dados danificados neste aparelho, que o app não consegue ler. Nada foi alterado nos seus dados."

  await cartao(page).getByRole("button", { name: "Exportar backup" }).click()
  await expect(cartao(page).getByRole("alert")).toHaveText(aviso)

  // O mesmo no painel de importação ("Baixar backup dos dados atuais").
  await escolherArquivo(page)
  await painel(page).getByRole("button", { name: "Baixar backup dos dados atuais" }).click()
  await expect(painel(page).getByRole("alert")).toHaveText(aviso)

  // Nenhum Blob foi criado para baixar, nem houve download.
  expect(await page.evaluate(() => (window as unknown as { __baixado: Promise<string> | null }).__baixado)).toBeNull()
  expect(downloads).toBe(0)
})

// Registro cujo Plano não existe: nenhuma tela quebra (tratam como dia sem
// plano); por isso o backup o aceita, com aviso.
const ORFAOS = "pesos=serie&semana=atividades&hoje=treino&referencia=quebrada"
for (const [rota, titulo] of [
  ["/hoje", null], ["/dia/2026-07-28", "Nada a registrar"], ["/semana", null], ["/diario", "Diário"],
  ["/calendario", "Calendário"], ["/progresso", "Progresso"], ["/eras", "Eras"], ["/perfil", null],
] as const) {
  test(`Registro sem Plano correspondente: ${rota} abre sem erro`, async ({ page }) => {
    const erros: string[] = []
    page.on("pageerror", (e) => erros.push(e.message))
    await abrir(page, rota, ORFAOS)
    await expect(page.getByRole("heading", titulo ? { level: 1, name: titulo } : { level: 1 }).first()).toBeVisible()
    if (rota === "/calendario") {
      await expect(page.locator("[data-data='2026-07-28']")).toHaveAttribute("aria-label", /sem plano/)
    }
    if (rota === "/semana") {
      // O cartão do dia sem plano também abre.
      await page.getByRole("button", { name: /^terça-feira, 28 de jul/ }).click()
      await expect(page.locator(".semana-tela__dia")).toContainText("Dia anterior ao seu primeiro Plano.")
    }
    expect(erros).toEqual([])
  })
}

test("Registros sem Plano correspondente: exportar avisa e entrega; importar avisa e devolve igual", async ({ page }) => {
  await semCompartilhar(page)
  await guardarDownloads(page)
  await abrir(page, "/perfil", ORFAOS)
  const aviso = "5 registros sem plano correspondente; serão importados."
  const exportar = async () => {
    await Promise.all([page.waitForEvent("download"), cartao(page).getByRole("button", { name: "Exportar backup" }).click()])
    return page.evaluate(() => (window as unknown as { __baixado: Promise<string> }).__baixado)
  }
  const texto = await exportar()
  await expect(cartao(page).getByText(`Backup salvo: kinetic-backup-2026-07-29.json. ${aviso}`)).toBeVisible()

  // Noutro aparelho (o harness sem o cenário): o mesmo arquivo entra.
  await abrir(page)
  await escolherTexto(page, texto)
  await expect(painel(page).locator("dt:text-is('Aviso') + dd")).toHaveText(aviso)
  await painel(page).getByRole("button", { name: "Substituir meus dados" }).click()
  await expect(cartao(page).getByText(/^Dados importados/)).toBeVisible()
  expect(JSON.parse(await exportar()).dados).toEqual(JSON.parse(texto).dados)
})

test("cancelar não muda nada e devolve o foco ao botão", async ({ page }) => {
  await abrir(page)
  await escolherArquivo(page)
  await expect(painel(page)).toBeVisible()
  await painel(page).getByRole("button", { name: "Cancelar" }).click()
  await expect(painel(page)).toHaveCount(0)
  await expect(cartao(page).getByRole("button", { name: "Importar backup" })).toBeFocused()
  await expect(page.locator(".k-cartao").filter({ hasText: "Plano atual" })).toContainText("Era 3")
  await expect(page.getByRole("link", { name: /^Eras/ })).toContainText("3 planos")

  // Esc também cancela.
  await escolherArquivo(page)
  await expect(painel(page)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(painel(page)).toHaveCount(0)
  await expect(page.locator(".k-cartao").filter({ hasText: "Plano atual" })).toContainText("Era 3")
})

test("arquivos que não servem: mensagem clara e nada muda", async ({ page }) => {
  await abrir(page)
  const alerta = cartao(page).getByRole("alert")

  await escolherTexto(page, "isto não é json", "notas.json")
  await expect(alerta).toHaveText("Este arquivo não é um backup do Kinetic.")

  await escolherTexto(page, JSON.stringify({ formato: "outro-app" }), "outro.json")
  await expect(alerta).toHaveText("Este arquivo não é um backup do Kinetic.")

  const semData = JSON.parse(await textoAtleta(page))
  delete semData.dados.registros[0].data
  await escolherTexto(page, JSON.stringify(semData))
  await expect(alerta).toHaveText("O backup está danificado ou incompleto.")

  const quebrado = JSON.parse(await textoAtleta(page))
  quebrado.dados.pesos[1].data = quebrado.dados.pesos[0].data
  await escolherTexto(page, JSON.stringify(quebrado))
  await expect(alerta).toHaveText("O backup tem dados inconsistentes. Há dois pesos no mesmo dia.")

  await escolherTexto(page, "", "vazio.json")
  await expect(alerta).toHaveText("O arquivo está vazio.")

  await expect(painel(page)).toHaveCount(0)
  await expect(page.locator(".k-cartao").filter({ hasText: "Plano atual" })).toContainText("Era 3")
})

test("backup de uma versão mais nova pede para atualizar o app", async ({ page }) => {
  await abrir(page)
  const novo = JSON.parse(await textoAtleta(page))
  novo.versao_formato = 2
  await escolherTexto(page, JSON.stringify(novo))
  await expect(cartao(page).getByRole("alert")).toHaveText(
    "Este backup foi feito numa versão mais nova do Kinetic. Atualize o app e tente de novo.",
  )
  await expect(painel(page)).toHaveCount(0)
})

test("onboarding: 'Restaurar de um backup' traz tudo e leva a Hoje", async ({ page }) => {
  await abrir(page, "/onboarding", "plano=nenhum")
  const restaurar = page.locator(".restaurar-backup")
  await expect(restaurar.getByRole("heading", { name: "Já usou o Kinetic em outro aparelho?" })).toBeVisible()
  await escolherArquivo(page)
  const p = painel(page)
  await expect(p).toContainText("2 planos · 10 registros · 5 pesos · 2 atividades")
  // O Usuário sem Plano já existe: o aviso de substituir aparece (0 planos).
  await expect(p.locator(".backup-painel__aviso")).toContainText("0 planos")
  await p.getByRole("button", { name: "Substituir meus dados" }).click()
  await expect(page).toHaveURL(/harness/)
  await expect(nav(page).getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page")
})

test("onboarding no modo de gerar novo plano não oferece restaurar", async ({ page }) => {
  await abrir(page, "/onboarding")
  await expect(page.getByRole("heading", { name: "Novo plano" })).toBeVisible()
  await expect(page.locator(".restaurar-backup")).toHaveCount(0)
})

test("acessibilidade: alvos de 44px, foco no painel, anúncio na região viva", async ({ page }) => {
  await abrir(page)
  for (const nome of ["Exportar backup", "Importar backup"]) {
    const caixa = await cartao(page).getByRole("button", { name: nome }).boundingBox()
    expect(caixa!.height).toBeGreaterThanOrEqual(44)
  }
  await expect(cartao(page).locator("[aria-live=polite]")).toHaveCount(1)

  await escolherArquivo(page)
  const p = painel(page)
  await expect(p).toBeVisible()
  // O foco está dentro do painel.
  expect(await p.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  for (const nome of ["Baixar backup dos dados atuais", "Cancelar", "Substituir meus dados"]) {
    const caixa = await p.getByRole("button", { name: nome }).boundingBox()
    expect(caixa!.height).toBeGreaterThanOrEqual(44)
  }
  // O aviso não depende só da cor: tem o texto forte "serão substituídos".
  await expect(p.locator(".backup-painel__aviso strong")).toHaveText("Seus dados atuais serão substituídos")
})
