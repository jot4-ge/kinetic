import { describe, it, expect } from "vitest"
import { desvioDoDia, gerarPlano } from "./index"
import type { EntradaGerarPlano } from "./index"
import { BANCO_REFEICOES, MOLDES_PADRAO, criarMolde } from "@/banco-opcoes"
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
  refeicoes_livres: [{ dia: "Sabado" }],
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

  it("as sessões de treino saem da divisão pela rotina; metas e checklist não mudam", () => {
    const padrao = gerarPlano(ATLETA)
    const plano = gerarPlano({ ...ATLETA, rotina: ROTINA })
    expect(plano.sessoes_treino.map(s => s.dia_da_semana)).toEqual(["Segunda", "Quarta"])
    const semCardapio = { perfis_refeicao: [], sessoes_treino: [] }
    expect({ ...plano, ...semCardapio }).toEqual({ ...padrao, ...semCardapio })
  })

  // As restrições não a tiram: o conteúdo é livre, e o aviso diz isso.
  it.each(["almoco", "jantar"] as const)("a Refeição Livre no %s é fixa, nunca escala, e as outras fecham a meta", refeicao => {
    const { opcao } = BANCO_REFEICOES.find(e => e.opcao.id === "refeicao-livre")!
    for (const objetivo of ["Cutting", "Manutencao", "Bulk", "Recomposicao"] as const) {
      for (const restricoes of [undefined, ["carne", "gluten", "lactose"] as const]) {
        const plano = gerarPlano({
          ...ATLETA, objetivo, rotina: { ...ROTINA, refeicoes_livres: [{ dia: "Domingo", refeicao }], restricoes },
        })
        const livres = plano.perfis_refeicao.flatMap(p => p.refeicoes.flatMap(r =>
          r.opcoes.filter(o => o.id === "refeicao-livre").map(o => ({ dias: p.dias, slot: r.id, o }))))
        expect(livres).toEqual([{ dias: ["Domingo"], slot: refeicao, o: { ...opcao, porcao: 1 } }])
        if (restricoes) continue
        const domingo = plano.perfis_refeicao.find(p => p.dias.includes("Domingo"))!
        expect(desvioDoDia(domingo.refeicoes, plano.meta_calorica_diaria).fora_da_tolerancia).toBe(false)
      }
    }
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
