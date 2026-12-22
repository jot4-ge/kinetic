import { describe, it, expect } from "vitest"
import {
  DESTINOS, caminhoDeRetornoValido, destinoDaRota, destinoDoEstado, origemDoEstado, retornoDoEstado, rotuloDoVoltar,
  voltarDaRota, voltarDoEstado,
} from "./navegacao-core"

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
    // Fase 6b: /historico/:planoId redireciona para /diario?era=; o padrão é o Perfil.
    expect(voltarDaRota("/historico/plano-1")).toBe("/perfil")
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
    expect(rotuloDoVoltar("/perfil")).toBe("Voltar para o Perfil")
    expect(rotuloDoVoltar("/historico")).toBe("Voltar")
  })
})

describe("Perfil como origem (fase 6a)", () => {
  it("aceita /perfil vindo do state", () => {
    expect(origemDoEstado({ origem: "/perfil" })).toBe("/perfil")
  })

  it("calendário e dia abertos pelo Perfil voltam para o Perfil", () => {
    expect(voltarDaRota("/calendario", "/perfil")).toBe("/perfil")
    expect(voltarDaRota("/dia/2026-07-20", "/perfil")).toBe("/perfil")
  })

  it("a barra destaca quem abriu o calendário e o dia", () => {
    expect(destinoDaRota("/calendario", "/perfil")).toBe("perfil")
    expect(destinoDaRota("/dia/2026-07-20", "/perfil")).toBe("perfil")
    expect(destinoDaRota("/calendario", "/progresso")).toBe("progresso")
    expect(destinoDaRota("/dia/2026-07-20", "/progresso")).toBe("progresso")
    expect(destinoDaRota("/calendario", "/semana")).toBe("semana")
    expect(destinoDaRota("/calendario", null)).toBe("semana")
  })

  it("a origem não muda o destino das outras rotas", () => {
    expect(destinoDaRota("/hoje", "/perfil")).toBe("hoje")
    expect(destinoDaRota("/semana", "/perfil")).toBe("semana")
    expect(destinoDaRota("/historico", "/semana")).toBe("perfil")
    expect(destinoDaRota("/onboarding", "/perfil")).toBeNull()
  })
})

// ─── Fase 6b: Diário, Eras e retorno no state (ADR-0025) ──────────────────────

describe("Diário e Eras (fase 6b)", () => {
  it("acendem Perfil e voltam ao Perfil (ou a quem os abriu)", () => {
    expect(destinoDaRota("/diario")).toBe("perfil")
    expect(destinoDaRota("/eras")).toBe("perfil")
    expect(voltarDaRota("/diario")).toBe("/perfil")
    expect(voltarDaRota("/diario", "/eras")).toBe("/eras")
    expect(voltarDaRota("/eras")).toBe("/perfil")
    expect(voltarDaRota("/eras", "/diario")).toBe("/diario")
    expect(rotuloDoVoltar("/diario?era=x")).toBe("Voltar para o Diário")
    expect(rotuloDoVoltar("/eras")).toBe("Voltar para as Eras")
    expect(rotuloDoVoltar("/calendario?mes=2026-11")).toBe("Voltar para o Calendário")
  })

  it("Calendário e dia abertos pelo Diário acendem Perfil e voltam ao Diário", () => {
    expect(destinoDaRota("/calendario", "/diario")).toBe("perfil")
    expect(voltarDaRota("/calendario", "/diario")).toBe("/diario")
    expect(voltarDaRota("/dia/2026-12-08", "/diario")).toBe("/diario")
  })

  it("o dia aberto pelo Calendário volta ao Calendário e acende quem abriu o Calendário", () => {
    const state = { origem: "/calendario", retorno: { caminho: "/calendario?mes=2026-11", state: { origem: "/progresso" } } }
    expect(voltarDoEstado("/dia/2026-11-20", state)).toEqual({ para: "/calendario?mes=2026-11", state: { origem: "/progresso" } })
    expect(destinoDoEstado("/dia/2026-11-20", state)).toBe("progresso")
    expect(destinoDoEstado("/dia/2026-11-20", { origem: "/calendario" })).toBe("semana")
    expect(destinoDoEstado("/calendario", { origem: "/perfil" })).toBe("perfil")
  })
})

describe("retorno no state", () => {
  it("cadeia Eras → Diário da era → dia: o dia volta ao Diário filtrado, com o state dele", () => {
    const doDiario = { origem: "/eras", foco: "2026-10-13" }
    const state = { origem: "/diario", retorno: { caminho: "/diario?era=fixture-plano-1", state: doDiario } }
    expect(voltarDoEstado("/dia/2026-10-13", state)).toEqual({ para: "/diario?era=fixture-plano-1", state: doDiario })
    // E o Diário, com o state restaurado, volta às Eras.
    expect(voltarDoEstado("/diario", doDiario)).toEqual({ para: "/eras", state: null })
  })

  it("sem state: os padrões de sempre", () => {
    expect(voltarDoEstado("/dia/2026-10-13", null)).toEqual({ para: "/semana", state: null })
    expect(voltarDoEstado("/diario", undefined)).toEqual({ para: "/perfil", state: null })
    expect(voltarDoEstado("/perfil", null)).toBeNull()
  })

  it("só caminhos internos de rotas conhecidas", () => {
    for (const ok of ["/diario", "/diario?era=fixture-plano-1", "/eras", "/calendario?mes=2026-11", "/dia/2026-12-08", "/perfil", "/semana", "/progresso", "/hoje"]) {
      expect(caminhoDeRetornoValido(ok)).toBe(ok)
    }
    for (const ruim of [
      "https://exemplo.invalid/diario", "//exemplo.invalid/diario", "/diario//x", "diario", "/admin", "/historico",
      "/dia/ontem", "/diario?era=<script>", "/diario?x=a b", "/diario#topo", "javascript:alert(1)", "/diario\\x",
      "/calendario?mes=2026-11&volta=https://x", 42, null, undefined, {}, "/" + "a".repeat(300),
    ]) {
      expect(caminhoDeRetornoValido(ruim)).toBeNull()
    }
  })

  it("retorno inválido ou incoerente com a origem cai no padrão", () => {
    const casos: unknown[] = [
      { origem: "/diario", retorno: { caminho: "https://exemplo.invalid", state: null } },
      { origem: "/diario", retorno: { caminho: "//exemplo.invalid/diario" } },
      { origem: "/diario", retorno: { caminho: "/eras" } }, // rota diferente da origem
      { origem: "/diario", retorno: "/diario?era=x" },
      { origem: "/nao-existe", retorno: { caminho: "/diario" } },
      { retorno: { caminho: "/diario" } },
    ]
    for (const state of casos) {
      expect(retornoDoEstado(state)).toBeNull()
    }
    expect(voltarDoEstado("/dia/2026-10-13", casos[0])).toEqual({ para: "/diario", state: null })
    expect(voltarDoEstado("/dia/2026-10-13", casos[4])).toEqual({ para: "/semana", state: null })
  })
})
