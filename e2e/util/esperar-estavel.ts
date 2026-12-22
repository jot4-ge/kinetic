// Espera a página ficar visualmente estável antes de uma captura:
//
// 1. fontes carregadas;
// 2. nenhuma animação em andamento (transições CSS, animações CSS e Web
//    Animations, inclusive as recém-disparadas);
// 3. rolagem parada: a mesma posição em dois frames seguidos. O app usa
//    `scroll-behavior: smooth`, e a rolagem suave não aparece em
//    document.getAnimations();
// 4. opcional: a rolagem está na posição esperada (ex.: y = 0 numa captura
//    "topo" ou "inteira"), para que uma página rolada sem querer falhe com
//    mensagem clara em vez de virar uma captura deslocada;
// 5. mais dois frames pintados, para que o que reage ao fim das animações
//    também já esteja na tela.
//
// Sem espera fixa: tudo é condição, com limite de tempo. Se algo continuar
// animando ou rolando além do limite, falha dizendo o quê. Uma animação que
// nunca termina é um defeito a mostrar, não a esconder.
//
// page.clock.setFixedTime (usado pelos specs) só fixa a data: timers e
// requestAnimationFrame continuam rodando, então a espera funciona com ele.

import type { Page } from "@playwright/test"

export interface OpcoesEsperarEstavel {
  /** Tempo máximo para cada etapa (animações, rolagem). Padrão: 3000 ms. */
  readonly limiteMs?: number
  /** Posição de rolagem em que a captura tem de acontecer; x omitido vale 0. */
  readonly rolagemEsperada?: { readonly x?: number; readonly y: number }
}

export async function esperarEstavel(
  page: Page,
  { limiteMs = 3000, rolagemEsperada }: OpcoesEsperarEstavel = {},
): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready
  })

  await esperarAnimacoes(page, limiteMs)
  await esperarRolagemParada(page, limiteMs)

  if (rolagemEsperada) {
    const atual = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))
    const esperada = { x: rolagemEsperada.x ?? 0, y: rolagemEsperada.y }
    if (atual.x !== esperada.x || atual.y !== esperada.y) {
      throw new Error(
        `esperarEstavel: rolagem em x=${atual.x}, y=${atual.y}; esperada x=${esperada.x}, y=${esperada.y}`,
      )
    }
  }

  // Dois frames: o primeiro aplica o que reagiu ao fim das animações; o
  // segundo garante que esse estado foi pintado.
  await page.evaluate(
    () => new Promise<void>((pronto) => requestAnimationFrame(() => requestAnimationFrame(() => pronto()))),
  )
}

async function esperarAnimacoes(page: Page, limiteMs: number): Promise<void> {
  try {
    await page.waitForFunction(
      () => document.getAnimations().every((a) => a.playState !== "running" && !a.pending),
      undefined,
      { timeout: limiteMs, polling: "raf" },
    )
  } catch (erro) {
    const rodando = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" || a.pending)
        .map((a) => {
          const nome =
            a instanceof CSSTransition ? a.transitionProperty : a instanceof CSSAnimation ? a.animationName : a.id
          const alvo = a.effect instanceof KeyframeEffect ? a.effect.target : null
          const elemento = alvo
            ? alvo.tagName.toLowerCase() + [...alvo.classList].map((c) => `.${c}`).join("")
            : "(sem alvo)"
          return `${a.constructor.name} "${nome || "(sem nome)"}" em ${elemento}`
        }),
    )
    if (rodando.length === 0) throw erro
    const n = rodando.length
    throw new Error(
      `esperarEstavel: ${n} ${n === 1 ? "animação" : "animações"} ainda rodando após ${limiteMs} ms — ${rodando.join("; ")}`,
      { cause: erro },
    )
  }
}

// A mesma posição em dois frames seguidos. O polling "raf" avalia a condição
// uma vez por frame; a posição do frame anterior fica guardada na página.
async function esperarRolagemParada(page: Page, limiteMs: number): Promise<void> {
  await page.evaluate(() => {
    delete (window as { __esperarEstavelRolagem?: string }).__esperarEstavelRolagem
  })
  try {
    await page.waitForFunction(
      () => {
        const w = window as { __esperarEstavelRolagem?: string }
        const agora = `${window.scrollX},${window.scrollY}`
        const antes = w.__esperarEstavelRolagem
        w.__esperarEstavelRolagem = agora
        return antes === agora
      },
      undefined,
      { timeout: limiteMs, polling: "raf" },
    )
  } catch (erro) {
    const pos = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))
    throw new Error(
      `esperarEstavel: a rolagem não parou em ${limiteMs} ms (última posição x=${pos.x}, y=${pos.y})`,
      { cause: erro },
    )
  }
}
