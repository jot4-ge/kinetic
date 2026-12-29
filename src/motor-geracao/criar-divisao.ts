// Divisão de treino a partir da Rotina informada (ADR-0030). Função pura e
// determinística: uma sessão para cada dia pedido, com os exercícios escolhidos
// pela classificação do Banco. Sem rotina, o treino é o preset (selecao-treino.ts).

import {
  BANCO_EXERCICIOS, CLASSIFICACAO_EXERCICIOS, ISOLADO_DO_MESMO_GRUPO, LOCAIS_DE_TREINO, NIVEIS_DE_EXPERIENCIA,
  VAGAS_DA_SESSAO, sessoesDaSemana, treinoDaRotina,
} from "@/banco-opcoes"
import type { IdDeSessao, PadraoDeMovimento, TempoDeTreino, TreinoInformado } from "@/banco-opcoes"
import type { DiaDaSemana, Exercicio, SessaoTreino } from "@/types"

const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]

// Estimativa do produto, a validar com profissional: cerca de 8 min por exercício.
// O tempo limita só a quantidade; as séries são fixas no Banco.
export const EXERCICIOS_POR_TEMPO: Readonly<Record<TempoDeTreino, number>> = { 30: 3, 45: 4, 60: 6, 75: 8 }

export interface PerfilDeTreino {
  readonly treino: TreinoInformado
  readonly menor: boolean // menor de 18 anos
}

const PADRAO: PerfilDeTreino = { treino: treinoDaRotina({}), menor: false }

// Os exercícios que servem para o local e para o nível pedido ou os abaixo, nunca
// acima. Menores de 18 anos ficam sem o nível avançado e sem "até a falha":
// PROVISÓRIO, pendente de profissional de educação física (docs/ideias.md).
export function exerciciosDisponiveis({ treino, menor }: PerfilDeTreino): readonly Exercicio[] {
  const teto = NIVEIS_DE_EXPERIENCIA.indexOf(menor && treino.experiencia === "avancado" ? "intermediario" : treino.experiencia)
  return BANCO_EXERCICIOS.filter(({ id, repeticao }) => {
    const { local, nivel } = CLASSIFICACAO_EXERCICIOS[id]
    // LOCAIS_DE_TREINO vai do mais equipado ao menos.
    return LOCAIS_DE_TREINO.indexOf(local) >= LOCAIS_DE_TREINO.indexOf(treino.local) &&
      NIVEIS_DE_EXPERIENCIA.indexOf(nivel) <= teto &&
      !(menor && repeticao.tipo === "Falha")
  })
}

const prefixoDoId = (dia: DiaDaSemana) => `sessao-${dia.toLowerCase()}-`

// Quantos exercícios a sessão teria se o Banco tivesse todos.
export function exerciciosEsperados({ id, dia_da_semana }: SessaoTreino, tempo_min: TempoDeTreino): number {
  const vagas = VAGAS_DA_SESSAO[id.slice(prefixoDoId(dia_da_semana).length) as IdDeSessao]
  return Math.min(vagas.length, EXERCICIOS_POR_TEMPO[tempo_min])
}

export function criarDivisao(dias_treino: readonly DiaDaSemana[], perfil: PerfilDeTreino = PADRAO): readonly SessaoTreino[] {
  for (const dia of dias_treino) {
    if (!SEMANA.includes(dia)) throw new Error(`Rotina: dia de treino desconhecido, "${dia}".`)
  }
  if (new Set(dias_treino).size !== dias_treino.length) throw new Error("Rotina: dia de treino repetido.")

  const dias = SEMANA.filter(d => dias_treino.includes(d))
  // Domingo e segunda também são seguidos.
  const diasSeguidos = dias.some(d => dias.includes(SEMANA[(SEMANA.indexOf(d) + 1) % SEMANA.length]))

  const disponiveis = exerciciosDisponiveis(perfil)
  const doPadrao = (padrao: PadraoDeMovimento) =>
    disponiveis.filter(e => CLASSIFICACAO_EXERCICIOS[e.id].padrao === padrao)
  const maximo = EXERCICIOS_POR_TEMPO[perfil.treino.tempo_min]

  const usos = new Map<Exercicio, number>()
  const sessoesFeitas = new Set<string>()
  const chave = (exercicios: readonly Exercicio[]) => exercicios.map(e => e.id).sort().join()

  // Cada vaga fica com o exercício menos usado na semana; empate, a ordem do Banco.
  // Vaga sem exercício que sirva fica de fora: nada é improvisado.
  const escolher = (sessao: IdDeSessao): readonly Exercicio[] => {
    let escolhidos: readonly Exercicio[] = []
    const descartados: Exercicio[] = []
    let completa: readonly Exercicio[] | undefined
    for (const padrao of VAGAS_DA_SESSAO[sessao]) {
      if (escolhidos.length === maximo) {
        if (!sessoesFeitas.has(chave(escolhidos))) break
        // Igual a outra sessão da semana: a próxima vaga entra no lugar da última.
        completa ??= escolhidos
        descartados.push(escolhidos[maximo - 1])
        escolhidos = escolhidos.slice(0, -1)
      }
      const doComposto = doPadrao(padrao)
      const isolado = ISOLADO_DO_MESMO_GRUPO[padrao]
      const candidatos = doComposto.length > 0 || !isolado ? doComposto : doPadrao(isolado)
      const [escolhido] = candidatos
        .filter(e => !escolhidos.includes(e) && !descartados.includes(e))
        .sort((a, b) => (usos.get(a) ?? 0) - (usos.get(b) ?? 0))
      if (escolhido) escolhidos = [...escolhidos, escolhido]
    }
    // A troca não pode encurtar a sessão.
    if (completa && escolhidos.length < maximo) escolhidos = completa
    for (const e of escolhidos) usos.set(e, (usos.get(e) ?? 0) + 1)
    sessoesFeitas.add(chave(escolhidos))
    return escolhidos
  }

  return sessoesDaSemana(dias.length, diasSeguidos).map((sessao, i) => ({
    // Diferente dos ids do preset ("sessao-segunda"), que continuam valendo.
    id: `${prefixoDoId(dias[i])}${sessao}`,
    dia_da_semana: dias[i],
    slots: escolher(sessao).map((e, n) => ({
      id: `slot-${n + 1}`,
      ordem: n + 1,
      opcoes: [{ id: e.id as string, exercicio_id: e.id }],
    })),
    tem_jj: false, // legado (ADR-0024)
  }))
}
