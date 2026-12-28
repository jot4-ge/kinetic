// Invariante de segurança (ADR-0029): com qualquer restrição ativa, nenhum
// cardápio gerado contém Opção marcada com ela.

import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaCalculo } from "./index"
import type { RefeicoesPorDia, RotinaInformada } from "@/banco-opcoes"
import { perfilDeRefeicaoSchema } from "@/types"
import type { RestricaoAlimentar } from "@/types"

const EVITAVEIS = ["lactose", "gluten", "oleaginosas", "ovo", "carne"] as const
const CONJUNTOS = Array.from({ length: 2 ** EVITAVEIS.length }, (_, bits) => EVITAVEIS.filter((_, i) => (bits >> i) & 1))

// Os ingredientes na descrição, sem depender do marcador.
const INGREDIENTES: Readonly<Record<RestricaoAlimentar, RegExp>> = {
  lactose: /whey|leite|iogurte|queijo/i,
  gluten: /p[ãa]o|pães|aveia|macarr/i,
  oleaginosas: /amendoim|castanha/i,
  ovo: /\bovos?\b|omelete|\bclaras?\b|macarr|hamb[úu]rguer|p[ãa]o de forma/i,
  carne: /frango|carne|patinho/i,
  suplemento: /whey/i,
}

// Atletas fictícios.
const ATLETAS: readonly EntradaCalculo[] = (["Cutting", "Manutencao", "Bulk", "Recomposicao"] as const).flatMap(objetivo => [
  { peso_kg: 55, altura_cm: 160, idade: 40, sexo: "F" as const, fator_atividade: "Sedentario" as const, objetivo },
  { peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M" as const, fator_atividade: "ModeramenteAtivo" as const, objetivo },
  { peso_kg: 105, altura_cm: 185, idade: 20, sexo: "M" as const, fator_atividade: "ExtremamenteAtivo" as const, objetivo },
])

function violacoes(atleta: EntradaCalculo, restricoes: RotinaInformada["restricoes"], whey: boolean, refeicoes_por_dia: RefeicoesPorDia) {
  const plano = gerarPlano({
    ...atleta,
    rotina: {
      dias_treino: ["Segunda"], refeicoes_por_dia, acordar: "07:00", dormir: "23:00",
      horario_treino: { Segunda: "18:00" }, restricoes, suplementos: { whey, creatina: false },
    },
  })
  const evitar: RestricaoAlimentar[] = [...(restricoes ?? []), ...(whey ? [] : ["suplemento" as const])]
  return plano.perfis_refeicao.flatMap(p => [
    ...(perfilDeRefeicaoSchema.safeParse(p).success ? [] : ["schema"]),
    ...p.refeicoes.filter(r => r.opcoes.length !== 1).map(r => `${r.id}: ${r.opcoes.length} Opções`),
    ...p.refeicoes.flatMap(r => r.opcoes)
      .filter(o => evitar.some(e => o.restricoes?.includes(e) || INGREDIENTES[e].test(o.descricao)))
      .map(o => o.id),
  ])
}

describe("nenhum cardápio contém o que a pessoa evita", () => {
  // Cada conjunto passa por 3 dos 12 atletas em cada número de refeições, girando.
  it.each([3, 4, 5] as const)("%i refeições, 32 conjuntos, com e sem whey", n => {
    CONJUNTOS.forEach((restricoes, i) => [true, false].forEach((whey, w) => {
      for (let k = 0; k < 3; k++) {
        const atleta = ATLETAS[(i + w + n + k * 5) % ATLETAS.length]
        expect(violacoes(atleta, restricoes, whey, n), `${restricoes} whey=${whey}`).toEqual([])
      }
    }))
  }, 30_000)

  // Com 6 refeições a geração é cara (PR 3e): os conjuntos de duas ou mais restrições.
  it("6 refeições", () => {
    CONJUNTOS.filter(c => c.length >= 2).forEach((restricoes, i) => {
      expect(violacoes(ATLETAS[i % ATLETAS.length], restricoes, i % 2 === 0, 6), `${restricoes}`).toEqual([])
    })
  }, 30_000)
})
