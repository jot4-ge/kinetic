// ADR-0029: gerar sem Rotina informada (os Moldes padrão) é só do app atual. O
// onboarding da fase 5 sempre envia a rotina; quando ele chegar, este teste passa
// a exigir o contrário.

import { describe, it, expect, vi } from "vitest"
import * as motor from "@/motor-geracao"
import { construirUsuarioEPlano } from "./onboarding-core"

vi.mock("@/motor-geracao", { spy: true })

// Todo o código do app, sem os testes, como texto.
const FONTES = import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}"], {
  query: "?raw", import: "default", eager: true,
})

describe("geração sem Rotina informada", () => {
  it("o onboarding atual não envia rotina, moldes nem dias de treino", () => {
    construirUsuarioEPlano(
      { nome: "Atleta", peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao" },
      { gerarId: () => "plano-1", agora: () => new Date(2026, 0, 5) },
    )
    const [entrada] = vi.mocked(motor.gerarPlanoComAvisos).mock.calls[0]
    for (const campo of ["rotina", "moldes", "dias_treino"]) expect(entrada).not.toHaveProperty(campo)
  })

  it("fora do Motor, só o onboarding atual gera Planos", () => {
    const quemChama = Object.entries(FONTES)
      .filter(([arquivo, texto]) => !arquivo.startsWith("/src/motor-geracao/") && /\bgerarPlano(ComAvisos)?\(/.test(texto))
      .map(([arquivo]) => arquivo)
    expect(quemChama).toEqual(["/src/features/onboarding/onboarding-core.ts"])
  })
})
