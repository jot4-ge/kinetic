import { describe, it, expect } from "vitest"
import { DESTINOS, destinoDaRota, voltarDaRota } from "./navegacao-core"

describe("destinoDaRota", () => {
  it("quatro destinos, nesta ordem", () => {
    expect(DESTINOS.map((d) => [d.id, d.href])).toEqual([
      ["hoje", "/hoje"],
      ["semana", "/semana"],
      ["progresso", "/progresso"],
      ["perfil", "/perfil"],
    ])
  })

  it("cada rota acende o seu destino", () => {
    expect(destinoDaRota("/hoje")).toBe("hoje")
    expect(destinoDaRota("/semana")).toBe("semana")
    expect(destinoDaRota("/calendario")).toBe("semana")
    expect(destinoDaRota("/dia/2026-07-20")).toBe("semana")
    expect(destinoDaRota("/progresso")).toBe("progresso")
    expect(destinoDaRota("/perfil")).toBe("perfil")
  })

  it("o Histórico é segundo nível do Perfil", () => {
    expect(destinoDaRota("/historico")).toBe("perfil")
    expect(destinoDaRota("/historico/plano-1")).toBe("perfil")
    expect(destinoDaRota("/historicos")).toBeNull()
  })

  it("raiz e onboarding não têm navegação", () => {
    expect(destinoDaRota("/")).toBeNull()
    expect(destinoDaRota("/onboarding")).toBeNull()
  })
})

describe("voltarDaRota", () => {
  it("primeiro nível não tem retorno", () => {
    for (const rota of ["/hoje", "/semana", "/progresso", "/perfil", "/", "/onboarding"]) {
      expect(voltarDaRota(rota)).toBeNull()
    }
  })

  it("segundo nível volta um salto", () => {
    expect(voltarDaRota("/historico")).toBe("/perfil")
    expect(voltarDaRota("/historico/plano-1")).toBe("/historico")
    expect(voltarDaRota("/calendario")).toBe("/semana")
    expect(voltarDaRota("/dia/2026-07-20")).toBe("/semana")
  })
})
