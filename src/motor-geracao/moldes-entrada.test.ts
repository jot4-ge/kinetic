import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaGerarPlano } from "./index"
import { MOLDES_PADRAO } from "@/banco-opcoes"
import type { Molde } from "@/banco-opcoes"
import { perfilDeRefeicaoSchema } from "@/types"

// Atleta fictício.
const ATLETA: EntradaGerarPlano = {
  peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
}

const TRES_REFEICOES: Molde = {
  id: "TRES",
  dias: ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"],
  slots: [
    { id: "cafe-da-manha", tipo: "cafe", nome: "Café da manhã", horario: "08:00", opcoes: ["pao-com-ovos", "pao-ovos-cafe-com-leite"] },
    { id: "almoco", tipo: "principal", nome: "Almoço", horario: "13:00", opcoes: ["arroz-feijao-frango", "prato-reforcado-carne"] },
    { id: "jantar", tipo: "principal", nome: "Jantar", horario: "20:00", opcoes: ["arroz-feijao-carne", "prato-reforcado-carne"] },
  ],
}

describe("gerarPlano com Moldes (ADR-0028)", () => {
  it("sem Moldes na entrada, usa os padrão", () => {
    expect(gerarPlano(ATLETA)).toEqual(gerarPlano({ ...ATLETA, moldes: MOLDES_PADRAO }))
  })

  it("outro Molde muda só o cardápio: refeições, horários e dias vêm dele", () => {
    const padrao = gerarPlano(ATLETA)
    const plano = gerarPlano({ ...ATLETA, moldes: [TRES_REFEICOES] })
    expect(plano.perfis_refeicao).toHaveLength(1)
    const [perfil] = plano.perfis_refeicao
    expect(perfilDeRefeicaoSchema.safeParse(perfil).success).toBe(true)
    expect(perfil.dias).toEqual(TRES_REFEICOES.dias)
    expect(perfil.refeicoes.map(r => [r.id, r.nome, r.horario])).toEqual(
      TRES_REFEICOES.slots.map(s => [s.id, s.nome, s.horario]),
    )
    for (const r of perfil.refeicoes) expect(r.opcoes).toHaveLength(1)
    expect({ ...plano, perfis_refeicao: [] }).toEqual({ ...padrao, perfis_refeicao: [] })
  })

  it("o Plano não guarda nada do Molde além do que já guardava", () => {
    for (const perfil of gerarPlano(ATLETA).perfis_refeicao) {
      expect(Object.keys(perfil)).toEqual(["dias", "refeicoes"])
      for (const r of perfil.refeicoes) expect(Object.keys(r)).toEqual(["id", "nome", "horario", "opcoes"])
    }
  })
})
