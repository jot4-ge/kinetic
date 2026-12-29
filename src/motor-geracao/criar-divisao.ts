// Divisão de treino a partir dos dias da Rotina informada (ADR-0030). Função pura
// e determinística: uma sessão para cada dia pedido, com os exercícios escolhidos
// pela classificação do Banco. Sem rotina, o treino é o preset (selecao-treino.ts).

import { BANCO_EXERCICIOS, CLASSIFICACAO_EXERCICIOS, VAGAS_DA_SESSAO, sessoesDaSemana } from "@/banco-opcoes"
import type { IdDeSessao, LocalDeTreino, NivelDeExperiencia } from "@/banco-opcoes"
import type { DiaDaSemana, Exercicio, SessaoTreino } from "@/types"

const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]

// Fixos até o PR 4c, que os recebe da rotina: 60 min na academia, intermediário.
export const EXERCICIOS_POR_SESSAO = 6
const LOCAL_PADRAO: LocalDeTreino = "academia"
const NIVEL_PADRAO: NivelDeExperiencia = "intermediario"

const LOCAIS: readonly LocalDeTreino[] = ["casa-sem-equipamento", "casa-halteres", "academia"]
const NIVEIS: readonly NivelDeExperiencia[] = ["iniciante", "intermediario", "avancado"]

const disponivel = ({ id }: Exercicio): boolean => {
  const { local, nivel } = CLASSIFICACAO_EXERCICIOS[id]
  return LOCAIS.indexOf(local) <= LOCAIS.indexOf(LOCAL_PADRAO) && NIVEIS.indexOf(nivel) <= NIVEIS.indexOf(NIVEL_PADRAO)
}

export function criarDivisao(dias_treino: readonly DiaDaSemana[]): readonly SessaoTreino[] {
  for (const dia of dias_treino) {
    if (!SEMANA.includes(dia)) throw new Error(`Rotina: dia de treino desconhecido, "${dia}".`)
  }
  if (new Set(dias_treino).size !== dias_treino.length) throw new Error("Rotina: dia de treino repetido.")

  const dias = SEMANA.filter(d => dias_treino.includes(d))
  // Domingo e segunda também são seguidos.
  const diasSeguidos = dias.some(d => dias.includes(SEMANA[(SEMANA.indexOf(d) + 1) % SEMANA.length]))

  const candidatos = BANCO_EXERCICIOS.filter(disponivel)
  const usos = new Map<Exercicio, number>()

  // Cada vaga fica com o exercício menos usado na semana; empate, a ordem do Banco.
  // Vaga sem exercício que sirva fica de fora: nada é improvisado.
  const escolher = (sessao: IdDeSessao): readonly Exercicio[] => {
    const escolhidos: Exercicio[] = []
    for (const padrao of VAGAS_DA_SESSAO[sessao]) {
      if (escolhidos.length === EXERCICIOS_POR_SESSAO) break
      const [escolhido] = candidatos
        .filter(e => CLASSIFICACAO_EXERCICIOS[e.id].padrao === padrao && !escolhidos.includes(e))
        .sort((a, b) => (usos.get(a) ?? 0) - (usos.get(b) ?? 0))
      if (!escolhido) continue
      escolhidos.push(escolhido)
      usos.set(escolhido, (usos.get(escolhido) ?? 0) + 1)
    }
    return escolhidos
  }

  return sessoesDaSemana(dias.length, diasSeguidos).map((sessao, i) => ({
    // Diferente dos ids do preset ("sessao-segunda"), que continuam valendo.
    id: `sessao-${dias[i].toLowerCase()}-${sessao}`,
    dia_da_semana: dias[i],
    slots: escolher(sessao).map((e, n) => ({
      id: `slot-${n + 1}`,
      ordem: n + 1,
      opcoes: [{ id: e.id as string, exercicio_id: e.id }],
    })),
    tem_jj: false, // legado (ADR-0024)
  }))
}
