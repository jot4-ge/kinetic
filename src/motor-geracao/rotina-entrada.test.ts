import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaGerarPlano } from "./index"
import { MOLDES_PADRAO, criarMolde } from "@/banco-opcoes"
import type { RotinaInformada } from "@/banco-opcoes"
import { perfilDeRefeicaoSchema } from "@/types"

// Atleta fictício.
const ATLETA: EntradaGerarPlano = {
  peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
}

const ROTINA: RotinaInformada = {
  dias_treino: ["Segunda", "Quarta"],
  refeicoes_por_dia: 4,
  acordar: "07:00",
  dormir: "23:00",
  horario_treino: { Segunda: "18:00", Quarta: "18:00" },
  refeicao_livre: "Sabado",
}

describe("gerarPlano com Rotina informada (ADR-0029)", () => {
  it("os Perfis de Dia seguem os Moldes da rotina, com uma Opção por Refeição", () => {
    const plano = gerarPlano({ ...ATLETA, rotina: ROTINA })
    const moldes = criarMolde(ROTINA)
    expect(plano.perfis_refeicao.map(p => p.dias)).toEqual(moldes.map(m => m.dias))
    plano.perfis_refeicao.forEach((perfil, i) => {
      expect(perfilDeRefeicaoSchema.safeParse(perfil).success).toBe(true)
      expect(perfil.refeicoes.map(r => [r.id, r.nome, r.horario])).toEqual(
        moldes[i].slots.map(s => [s.id, s.nome, s.horario]),
      )
      for (const r of perfil.refeicoes) expect(r.opcoes).toHaveLength(1)
    })
  })

  it("as sessões de treino saem dos dias da rotina; metas e checklist não mudam", () => {
    const padrao = gerarPlano(ATLETA)
    const plano = gerarPlano({ ...ATLETA, rotina: ROTINA })
    expect(plano.sessoes_treino.map(s => s.dia_da_semana)).toEqual(["Segunda", "Quarta"])
    const semCardapio = { perfis_refeicao: [], sessoes_treino: [] }
    expect({ ...plano, ...semCardapio }).toEqual({ ...padrao, ...semCardapio })
  })

  it("a Refeição Livre aparece no dia escolhido", () => {
    const sabado = gerarPlano({ ...ATLETA, rotina: ROTINA }).perfis_refeicao.find(p => p.dias.includes("Sabado"))!
    expect(sabado.refeicoes.find(r => r.id === "almoco")!.opcoes[0].id).toBe("refeicao-livre")
  })

  it("rotina junto de moldes ou de dias_treino é erro", () => {
    expect(() => gerarPlano({ ...ATLETA, rotina: ROTINA, moldes: MOLDES_PADRAO })).toThrow("rotina")
    expect(() => gerarPlano({ ...ATLETA, rotina: ROTINA, dias_treino: ["Segunda"] })).toThrow("rotina")
  })

  it("sem rotina, é o preset", () => {
    expect(JSON.stringify(gerarPlano(ATLETA))).toBe(
      JSON.stringify(gerarPlano({ ...ATLETA, moldes: MOLDES_PADRAO })),
    )
  })
})
