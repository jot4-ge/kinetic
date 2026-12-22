import { describe, expect, it } from "vitest"
import {
  CHAVE_TEMA,
  COR_CLARO,
  COR_ESCURO,
  corDaBarra,
  lerPreferencia,
  scriptTemaInicial,
  type PreferenciaTema,
} from "./tema-core"

describe("lerPreferencia", () => {
  it("aceita light e dark", () => {
    expect(lerPreferencia("light")).toBe("light")
    expect(lerPreferencia("dark")).toBe("dark")
  })

  it("chave ausente ou valor inválido é Sistema", () => {
    for (const valor of [null, undefined, "", "sistema", "azul", "Light", " dark", 1, {}]) {
      expect(lerPreferencia(valor)).toBe("sistema")
    }
  })
})

describe("corDaBarra", () => {
  it("Claro e Escuro ignoram o sistema", () => {
    expect(corDaBarra("light", true)).toBe(COR_CLARO)
    expect(corDaBarra("light", false)).toBe(COR_CLARO)
    expect(corDaBarra("dark", true)).toBe(COR_ESCURO)
    expect(corDaBarra("dark", false)).toBe(COR_ESCURO)
  })

  it("Sistema segue o sistema", () => {
    expect(corDaBarra("sistema", true)).toBe(COR_ESCURO)
    expect(corDaBarra("sistema", false)).toBe(COR_CLARO)
  })
})

// ─── Script de abertura: o TEXTO gerado, executado contra um navegador falso ──

interface Ambiente {
  salvo?: string | null
  sistemaEscuro?: boolean
  storageLanca?: boolean
  semMatchMedia?: boolean
  matchMediaLanca?: boolean
  soAddListener?: boolean
}

function montar({ salvo = null, sistemaEscuro = false, storageLanca, semMatchMedia, matchMediaLanca, soAddListener }: Ambiente) {
  const atributos = new Map<string, string>()
  const meta = { content: "#07090C" }
  const ouvintes: (() => void)[] = []
  const armazenado = new Map<string, string>()
  if (salvo !== null) armazenado.set(CHAVE_TEMA, salvo)

  const consulta = {
    matches: sistemaEscuro,
    ...(soAddListener
      ? { addListener: (f: () => void) => ouvintes.push(f) }
      : { addEventListener: (_tipo: string, f: () => void) => ouvintes.push(f) }),
  }

  const janela: Record<string, unknown> = {
    document: {
      documentElement: {
        setAttribute: (n: string, v: string) => atributos.set(n, v),
        removeAttribute: (n: string) => atributos.delete(n),
      },
      querySelector: (s: string) =>
        s === 'meta[name="theme-color"]' ? { setAttribute: (_n: string, v: string) => (meta.content = v) } : null,
    },
  }
  Object.defineProperty(janela, "localStorage", {
    get() {
      if (storageLanca) throw new Error("SecurityError")
      return { getItem: (k: string) => armazenado.get(k) ?? null }
    },
  })
  if (!semMatchMedia) {
    janela.matchMedia = () => {
      if (matchMediaLanca) throw new Error("sem matchMedia")
      return consulta
    }
  }

  new Function("window", scriptTemaInicial())(janela)

  return {
    tema: () => atributos.get("data-theme") ?? null,
    cor: () => meta.content,
    ouvintes: () => ouvintes.length,
    salvar: (v: string | null) => (v === null ? armazenado.delete(CHAVE_TEMA) : armazenado.set(CHAVE_TEMA, v)),
    trocarSistema: (escuro: boolean) => {
      consulta.matches = escuro
      for (const f of ouvintes) f()
    },
  }
}

describe("scriptTemaInicial (texto executado)", () => {
  const casos: { salvo: string | null; sistemaEscuro: boolean; tema: PreferenciaTema | null; cor: string }[] = [
    { salvo: "light", sistemaEscuro: true, tema: "light", cor: COR_CLARO },
    { salvo: "light", sistemaEscuro: false, tema: "light", cor: COR_CLARO },
    { salvo: "dark", sistemaEscuro: false, tema: "dark", cor: COR_ESCURO },
    { salvo: "dark", sistemaEscuro: true, tema: "dark", cor: COR_ESCURO },
    { salvo: null, sistemaEscuro: true, tema: null, cor: COR_ESCURO },
    { salvo: null, sistemaEscuro: false, tema: null, cor: COR_CLARO },
    { salvo: "azul", sistemaEscuro: false, tema: null, cor: COR_CLARO },
    { salvo: "azul", sistemaEscuro: true, tema: null, cor: COR_ESCURO },
  ]

  for (const c of casos) {
    it(`salvo=${c.salvo}, sistema ${c.sistemaEscuro ? "escuro" : "claro"} → data-theme=${c.tema}, ${c.cor}`, () => {
      const nav = montar({ salvo: c.salvo, sistemaEscuro: c.sistemaEscuro })
      expect(nav.tema()).toBe(c.tema)
      expect(nav.cor()).toBe(c.cor)
    })
  }

  it("é uma expressão autocontida, sem helpers de transpilação", () => {
    const texto = scriptTemaInicial()
    expect(texto).not.toMatch(/__name|__vite|__vi_|require\(|import\(|export /)
    expect(texto).toContain(JSON.stringify(CHAVE_TEMA))
  })

  it("localStorage que lança cai em Sistema", () => {
    const nav = montar({ storageLanca: true, sistemaEscuro: true })
    expect(nav.tema()).toBeNull()
    expect(nav.cor()).toBe(COR_ESCURO)
  })

  it("matchMedia ausente cai em Sistema com o sistema claro, sem escuta", () => {
    const nav = montar({ semMatchMedia: true })
    expect(nav.tema()).toBeNull()
    expect(nav.cor()).toBe(COR_CLARO)
    expect(nav.ouvintes()).toBe(0)
  })

  it("matchMedia que lança também cai em Sistema", () => {
    const nav = montar({ matchMediaLanca: true, salvo: "dark" })
    expect(nav.tema()).toBe("dark")
    expect(nav.cor()).toBe(COR_ESCURO)
  })

  it("com Sistema, trocar o tema do sistema atualiza o theme-color na hora", () => {
    const nav = montar({ sistemaEscuro: true })
    nav.trocarSistema(false)
    expect(nav.tema()).toBeNull()
    expect(nav.cor()).toBe(COR_CLARO)
    nav.trocarSistema(true)
    expect(nav.cor()).toBe(COR_ESCURO)
  })

  it("com Claro ou Escuro salvo, a troca do sistema não muda nada", () => {
    for (const salvo of ["light", "dark"] as const) {
      const nav = montar({ salvo, sistemaEscuro: salvo === "light" })
      const [tema, cor] = [nav.tema(), nav.cor()]
      nav.trocarSistema(salvo !== "light")
      expect(nav.tema()).toBe(tema)
      expect(nav.cor()).toBe(cor)
    }
  })

  it("relê a preferência a cada troca: escolha feita depois da abertura vale", () => {
    const nav = montar({ salvo: "light", sistemaEscuro: false })
    nav.salvar(null) // usuário escolheu Sistema no Perfil
    nav.trocarSistema(true)
    expect(nav.cor()).toBe(COR_ESCURO)
  })

  it("navegador antigo só com addListener também é ouvido", () => {
    const nav = montar({ soAddListener: true, sistemaEscuro: false })
    nav.trocarSistema(true)
    expect(nav.cor()).toBe(COR_ESCURO)
  })
})
