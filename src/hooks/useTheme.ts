// Preferência de tema — dark/light seguindo prefers-color-scheme por padrão,
// com override manual persistido (brand §9; tokens em src/styles/theme.css).
// A regra (ler a preferência, decidir data-theme e theme-color) vive em
// tema-core.ts, compartilhada com o script de abertura.
//
// Como o CSS resolve cada valor:
//   'sistema' → sem atributo data-theme → prefers-color-scheme decide
//   'light'   → data-theme="light" → força claro (exclui o bloco @media dark)
//   'dark'    → data-theme="dark"  → força escuro
//
// theme.css já contém as três regras; este hook alterna o atributo no <html>
// e também mantém <meta name="theme-color"> (index.html) sincronizado — a
// barra do sistema/PWA instalado deve acompanhar o tema em uso, não só o
// valor estático de manifest.theme_color (que só vale para a splash nativa).

import { useCallback, useEffect, useState } from "react"
import { CHAVE_TEMA, aplicarTema, corDaBarra, lerPreferencia, type PreferenciaTema } from "./tema-core"

export type { PreferenciaTema } from "./tema-core"

function lerPreferenciaSalva(): PreferenciaTema {
  try {
    return lerPreferencia(localStorage.getItem(CHAVE_TEMA))
  } catch {
    return "sistema"
  }
}

function prefereSistemaEscuro(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
}

function aplicarThemeColor(pref: PreferenciaTema): void {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", corDaBarra(pref, prefereSistemaEscuro()))
}

function aplicar(pref: PreferenciaTema): void {
  aplicarTema(document, pref, corDaBarra(pref, prefereSistemaEscuro()))
}

export function useTheme() {
  const [preferencia, setPreferenciaState] = useState<PreferenciaTema>(lerPreferenciaSalva)

  // Reaplica quando a preferência muda (e no mount, cobrindo o valor inicial).
  useEffect(() => {
    aplicar(preferencia)
  }, [preferencia])

  // Em 'sistema', o SO pode trocar de tema com a app aberta — sem isto, o
  // CSS (media query) acompanha ao vivo mas o theme-color ficaria parado no
  // valor de quando a preferência foi setada por último.
  useEffect(() => {
    if (preferencia !== "sistema") return
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const ouvir = () => aplicarThemeColor(preferencia)
    mq.addEventListener("change", ouvir)
    return () => mq.removeEventListener("change", ouvir)
  }, [preferencia])

  const setPreferencia = useCallback((pref: PreferenciaTema) => {
    if (pref === "sistema") {
      localStorage.removeItem(CHAVE_TEMA)
    } else {
      localStorage.setItem(CHAVE_TEMA, pref)
    }
    setPreferenciaState(pref)
  }, [])

  return { preferencia, setPreferencia }
}
