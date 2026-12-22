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
// theme.css já contém as três regras. Na abertura, o script injetado no
// index.html (vite.config.ts, temaNaAbertura) aplica o tema salvo antes da
// primeira pintura e ouve a troca de tema do sistema operacional para manter o
// <meta name="theme-color"> em 'sistema' — em qualquer tela. Este hook só cuida
// da escolha feita no Perfil: grava e aplica na hora.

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

function aplicar(pref: PreferenciaTema): void {
  aplicarTema(document, pref, corDaBarra(pref, prefereSistemaEscuro()))
}

export function useTheme() {
  const [preferencia, setPreferenciaState] = useState<PreferenciaTema>(lerPreferenciaSalva)

  // Reaplica quando a preferência muda (e no mount, cobrindo o valor inicial).
  useEffect(() => {
    aplicar(preferencia)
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
