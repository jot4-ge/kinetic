import { describe, it, expect } from "vitest"
import { DESTINOS, destinoDaRota, origemDoEstado, rotuloDoVoltar, voltarDaRota } from "./navegacao-core"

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

describe("origem do segundo nível (fase 5)", () => {
  it("calendário e dia voltam para quem os abriu", () => {
    expect(voltarDaRota("/calendario", "/progresso")).toBe("/progresso")
    expect(voltarDaRota("/dia/2026-07-20", "/progresso")).toBe("/progresso")
    expect(voltarDaRota("/calendario", "/semana")).toBe("/semana")
  })

  it("a origem não muda o retorno das outras rotas", () => {
    expect(voltarDaRota("/historico", "/progresso")).toBe("/perfil")
    expect(voltarDaRota("/progresso", "/semana")).toBeNull()
  })

  it("só aceita origens conhecidas vindas do state", () => {
    expect(origemDoEstado({ origem: "/progresso" })).toBe("/progresso")
    expect(origemDoEstado({ origem: "/semana" })).toBe("/semana")
    expect(origemDoEstado({ origem: "https://exemplo.invalid" })).toBeNull()
    expect(origemDoEstado({ origem: 1 })).toBeNull()
    expect(origemDoEstado(null)).toBeNull()
    expect(origemDoEstado(undefined)).toBeNull()
    expect(origemDoEstado("progresso")).toBeNull()
  })

  it("rótulo do Voltar nomeia o destino", () => {
    expect(rotuloDoVoltar("/semana")).toBe("Voltar para a Semana")
    expect(rotuloDoVoltar("/progresso")).toBe("Voltar para o Progresso")
    expect(rotuloDoVoltar("/perfil")).toBe("Voltar")
  })
})
