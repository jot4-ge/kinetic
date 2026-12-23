// Referência congelada das escolhas do Motor (ADR-0028), gerada antes de separar
// Molde e Banco: 300 perfis fictícios, 1.200 cardápios. Só pode ser refeita na
// fase 2 (curadoria do Banco), com o diff aprovado pelo dono do projeto.
//
// Cada linha é um perfil; cada grupo é um Perfil de Dia (CEDO, TERCA, SEXTA,
// FIM_DE_SEMANA): a posição da Opção escolhida em cada Refeição, "x" e o fator
// de porção. Ex.: "002111x0.7".

import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaCalculo } from "./index"
import { PERFIS_REFEICAO_PADRAO } from "@/banco-opcoes"
import type { FatorAtividade, ObjetivoDePlano } from "@/types"
import referencia from "./cardapios.golden.json"

const FATORES: FatorAtividade[] = ["Sedentario", "LevementeAtivo", "ModeramenteAtivo", "MuitoAtivo", "ExtremamenteAtivo"]
const OBJETIVOS: ObjetivoDePlano[] = ["Cutting", "Manutencao", "Bulk", "Recomposicao"]

const GRADE: EntradaCalculo[] = [55, 65, 76, 90, 105].flatMap(peso_kg =>
  [160, 172, 185].flatMap(altura_cm => [20, 30, 40, 55].flatMap(idade => (["M", "F"] as const).flatMap(sexo =>
    FATORES.flatMap(fator_atividade => OBJETIVOS.map(objetivo =>
      ({ peso_kg, altura_cm, idade, sexo, fator_atividade, objetivo })))))))

// 1 em cada 8, com a posição girando para cobrir todos os objetivos e fatores.
const AMOSTRA = GRADE.filter((_, i) => i % 8 === Math.floor(i / 8) % 8)

function resumo(entrada: EntradaCalculo): string {
  return gerarPlano(entrada).perfis_refeicao.map((perfil, p) => {
    const posicoes = perfil.refeicoes.map((r, i) =>
      PERFIS_REFEICAO_PADRAO[p].refeicoes[i].opcoes.findIndex(o => o.id === r.opcoes[0].id))
    const escalavel = perfil.refeicoes.flatMap(r => r.opcoes).find(o => o.escalavel !== false)
    return `${posicoes.join("")}x${escalavel?.porcao}`
  }).join(" ")
}

describe("escolhas do Motor — referência congelada", () => {
  it("300 perfis: mesmas Opções e mesmos fatores", () => {
    expect(AMOSTRA).toHaveLength(300)
    const porPerfil = (linhas: readonly string[]) =>
      Object.fromEntries(AMOSTRA.map((e, i) => [Object.values(e).join(" "), linhas[i]]))
    expect(referencia).toHaveLength(300)
    expect(porPerfil(AMOSTRA.map(resumo))).toEqual(porPerfil(referencia))
  })
})
