// Tema — núcleo puro, compartilhado pelo hook (useTheme) e pelo script que
// aplica o tema salvo antes da primeira pintura (index.html, via plugin em
// vite.config.ts).
//
// Regra (brand §9; tokens em src/styles/theme.css):
//   chave ausente ou valor inválido → 'sistema' → sem data-theme: o CSS segue
//                                      prefers-color-scheme
//   'light' / 'dark'                → data-theme="light" / "dark"
//
// Sem DOM nem dependências: este módulo também é importado pelo vite.config.ts
// (verificado sem a lib DOM), e as funções abaixo viram o texto do script de
// abertura via toString. Por isso cada uma é AUTOCONTIDA — não referencia nada
// de fora do próprio corpo (constantes de módulo, imports, helpers): tudo de que
// precisa chega por parâmetro. Os testes executam o texto gerado e o build é
// conferido em dist/index.html.

export type PreferenciaTema = "sistema" | "light" | "dark"

export const CHAVE_TEMA = "kinetic-tema"

// Espelham --bg de theme.css (claro "Pedra" / escuro "Negro"): só para o
// <meta name="theme-color">; a fonte da verdade visual continua sendo o CSS.
export const COR_CLARO = "#F1F3F3"
export const COR_ESCURO = "#07090C"

export function lerPreferencia(valor: unknown): PreferenciaTema {
  return valor === "light" || valor === "dark" ? valor : "sistema"
}

// Cor da barra do sistema para a preferência. Literais (não COR_CLARO/ESCURO)
// porque a função é serializada; o teste garante que batem com as constantes.
export function corDaBarra(preferencia: PreferenciaTema, sistemaEscuro: boolean): string {
  const escuro = preferencia === "dark" || (preferencia === "sistema" && sistemaEscuro)
  return escuro ? "#07090C" : "#F1F3F3"
}

// Tipos estruturais mínimos do que o tema toca no navegador — sem a lib DOM.
export interface DocumentoTema {
  readonly documentElement: {
    setAttribute(nome: string, valor: string): void
    removeAttribute(nome: string): void
  }
  querySelector(seletor: string): { setAttribute(nome: string, valor: string): void } | null
}

export interface ConsultaEsquema {
  readonly matches: boolean
  addEventListener?(tipo: "change", ouvinte: () => void): void
  addListener?(ouvinte: () => void): void
}

export interface JanelaTema {
  readonly document: DocumentoTema
  readonly localStorage?: { getItem(chave: string): string | null }
  readonly matchMedia?: (consulta: string) => ConsultaEsquema
}

export function aplicarTema(documento: DocumentoTema, preferencia: PreferenciaTema, cor: string): void {
  if (preferencia === "sistema") {
    documento.documentElement.removeAttribute("data-theme")
  } else {
    documento.documentElement.setAttribute("data-theme", preferencia)
  }
  const meta = documento.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute("content", cor)
}

// Corpo do script de abertura. Lê a preferência salva, aplica data-theme e
// theme-color e passa a ouvir a troca de tema do sistema operacional — em
// 'sistema', a troca atualiza o theme-color (o CSS já acompanha sozinho pela
// media query); com Claro ou Escuro salvo, não muda nada. A preferência é
// relida a cada troca, então vale também depois de uma escolha feita no Perfil.
//
// Nunca lança: localStorage inacessível (modo privado, política do navegador)
// ou matchMedia ausente caem em 'sistema' / sistema claro.
export function iniciarTema(
  janela: JanelaTema,
  chave: string,
  ler: (valor: unknown) => PreferenciaTema,
  cor: (preferencia: PreferenciaTema, sistemaEscuro: boolean) => string,
  aplicar: (documento: DocumentoTema, preferencia: PreferenciaTema, cor: string) => void,
): void {
  let consulta: ConsultaEsquema | null = null
  try {
    consulta = janela.matchMedia ? janela.matchMedia("(prefers-color-scheme: dark)") : null
  } catch {
    consulta = null
  }
  const preferencia = (): PreferenciaTema => {
    try {
      return ler(janela.localStorage ? janela.localStorage.getItem(chave) : null)
    } catch {
      return "sistema"
    }
  }
  const atualizar = (soSistema: boolean): void => {
    try {
      const atual = preferencia()
      if (soSistema && atual !== "sistema") return
      aplicar(janela.document, atual, cor(atual, consulta !== null && consulta.matches))
    } catch {
      // Sem tema aplicado, o CSS segue o sistema: o mesmo que 'sistema'.
    }
  }
  atualizar(false)
  try {
    if (consulta && consulta.addEventListener) {
      consulta.addEventListener("change", () => atualizar(true))
    } else if (consulta && consulta.addListener) {
      consulta.addListener(() => atualizar(true))
    }
  } catch {
    // Sem escuta: o theme-color fica no valor da abertura.
  }
}

// Texto do <script> de abertura: iniciarTema chamada com as funções acima.
export function scriptTemaInicial(): string {
  return `(${iniciarTema.toString()})(window, ${JSON.stringify(CHAVE_TEMA)}, ${lerPreferencia.toString()}, ${corDaBarra.toString()}, ${aplicarTema.toString()});`
}
