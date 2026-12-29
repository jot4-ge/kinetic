// Referência congelada do treino sem Rotina informada (ADR-0030), gerada antes da
// divisão nova: as cinco sessões, o filtro por dia nas 128 combinações de
// `dias_treino` e a prescrição dos exercícios. A divisão nova só vale com rotina.
// Só pode ser refeita com o diff aprovado pelo dono do projeto. Se este teste
// falhar, o erro está na mudança, não na referência.

import { describe, it, expect } from "vitest"
import { gerarPlano } from "./index"
import type { EntradaCalculo } from "./index"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import type { DiaDaSemana, FatorAtividade, ObjetivoDePlano } from "@/types"
import referencia from "./treino-padrao.golden.json"

const FATORES: FatorAtividade[] = ["Sedentario", "LevementeAtivo", "ModeramenteAtivo", "MuitoAtivo", "ExtremamenteAtivo"]
const OBJETIVOS: ObjetivoDePlano[] = ["Cutting", "Manutencao", "Bulk", "Recomposicao"]

// Atletas fictícios, inclusive menores de idade.
const ATLETAS: EntradaCalculo[] = (["M", "F"] as const).flatMap(sexo => [15, 28, 55].flatMap(idade =>
  FATORES.flatMap(fator_atividade => OBJETIVOS.map(objetivo =>
    ({ peso_kg: 76, altura_cm: 172, idade, sexo, fator_atividade, objetivo })))))

describe("treino sem rotina — referência congelada", () => {
  // O texto também pega campo a mais e ordem trocada.
  it("as cinco sessões são as mesmas, para qualquer pessoa", () => {
    for (const atleta of ATLETAS) {
      expect(JSON.stringify(gerarPlano(atleta).sessoes_treino)).toBe(JSON.stringify(referencia.sessoes))
    }
  })

  it("com dias_treino, 128 combinações: só o filtro das cinco sessões", () => {
    const combinacoes = Object.entries(referencia.por_dias_sem_rotina)
    expect(combinacoes).toHaveLength(128)
    for (const [dias, ids] of combinacoes) {
      const dias_treino = dias.split(" ").filter(Boolean) as DiaDaSemana[]
      const esperadas = ids.split(" ").filter(Boolean).map(id => referencia.sessoes.find(s => s.id === id))
      expect(JSON.stringify(gerarPlano({ ...ATLETAS[0], dias_treino }).sessoes_treino), dias).toBe(JSON.stringify(esperadas))
    }
  })

  // Exercício novo entra no fim do Banco e não aparece aqui (ADR-0030, PR 4d).
  it("os 43 exercícios da referência têm os mesmos nomes, grupos, séries e repetições", () => {
    expect(referencia.exercicios).toHaveLength(43)
    expect(JSON.stringify(BANCO_EXERCICIOS.slice(0, 43))).toBe(JSON.stringify(referencia.exercicios))
  })
})
