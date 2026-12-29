// ADR-0029, decisão 2, e ADR-0033: o primeiro uso sempre envia a Rotina informada.
// Gerar sem ela (os Moldes padrão) é só de quem já usa o app e ainda não a informou.

import { beforeEach, describe, it, expect, vi } from "vitest"
import * as motor from "@/motor-geracao"
import { construirUsuarioEPlano } from "./onboarding-core"
import { RASCUNHO_INICIAL, gerarDoRascunho, marcarDias, marcarSemTreino, type Rascunho } from "./fluxo-core"

vi.mock("@/motor-geracao", { spy: true })

// Todo o código do app, sem os testes, como texto.
const FONTES = import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}"], {
  query: "?raw", import: "default", eager: true,
})

const deps = { gerarId: () => "plano-1", agora: () => new Date(2026, 0, 5) }
const form = {
  nome: "Atleta", peso_kg: "76", altura_cm: "178", idade: "28", sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
}
const enviado = () => vi.mocked(motor.gerarPlanoComAvisos).mock.calls[0][0]

describe("a Rotina informada na geração", () => {
  beforeEach(() => {
    vi.mocked(motor.gerarPlanoComAvisos).mockClear()
  })

  it.each<[string, Rascunho]>([
    ["com treino", { ...marcarDias({ ...RASCUNHO_INICIAL, form }, ["Segunda", "Quinta"]), experiencia: "iniciante" }],
    ["com zero dias", marcarSemTreino({ ...RASCUNHO_INICIAL, form }, true)],
  ])("o primeiro uso sempre a envia: %s", (_, rascunho) => {
    gerarDoRascunho(rascunho, deps, null)
    expect(enviado().rotina).toMatchObject({ dias_treino: rascunho.dias, refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00" })
  })

  it("gerar de novo sem ter informado a rotina não envia rotina, moldes nem dias de treino", () => {
    const { usuario } = gerarDoRascunho({ ...RASCUNHO_INICIAL, form, semTreino: true }, deps, null)
    vi.mocked(motor.gerarPlanoComAvisos).mockClear()
    construirUsuarioEPlano(
      { nome: "Atleta", peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao" },
      deps, { ...usuario, rotina_informada: undefined }, undefined,
    )
    for (const campo of ["rotina", "moldes", "dias_treino"]) expect(enviado()).not.toHaveProperty(campo)
  })

  it("fora do Motor, só o onboarding gera Planos", () => {
    const quemChama = Object.entries(FONTES)
      .filter(([arquivo, texto]) => !arquivo.startsWith("/src/motor-geracao/") && /\bgerarPlano(ComAvisos)?\(/.test(texto))
      .map(([arquivo]) => arquivo)
    expect(quemChama).toEqual(["/src/features/onboarding/onboarding-core.ts"])
  })
})
