// Avisos da geração (ADR-0029): o que a pessoa precisa saber sobre o Plano que
// acabou de ser gerado. Funções puras, calculadas do resultado. Nunca são
// gravados no Plano.

import type { DiaDaSemana, GrupoMuscular, ObjetivoDePlano, PerfilDeRefeicao, SessaoTreino } from "@/types"
import { BANCO_EXERCICIOS, treinoDaRotina } from "@/banco-opcoes"
import type { Molde, RotinaInformada } from "@/banco-opcoes"
import { exerciciosDisponiveis, exerciciosEsperados } from "./criar-divisao"
import { desvioDoDia } from "./escala-porcao"
import { PISO_PROTEINA_PCT } from "./escolha-macros"
import { MAIORIDADE } from "./limites"
import type { ConteudoDoPlano } from "./montar-plano"
import type { ResultadoNutricional } from "./index"

export type AvisoDaGeracao =
  // Menor de 18 anos pediu Cutting e recebeu Manutenção.
  | { readonly tipo: "objetivo-ajustado"; readonly texto: string }
  // A meta calculada ficou abaixo do piso do app e subiu para ele.
  | { readonly tipo: "meta-no-piso"; readonly texto: string }
  // Todos os dias da semana com treino (ADR-0030).
  | { readonly tipo: "treino-sem-descanso"; readonly texto: string }
  // Menor de 18 anos pediu o nível avançado e recebeu até o intermediário.
  | { readonly tipo: "treino-ajustado-idade"; readonly texto: string }
  // Um grupo grande tem exercício no Banco, mas não coube nos dias e no tempo.
  | { readonly tipo: "treino-grupo-ausente"; readonly grupos: readonly GrupoMuscular[]; readonly texto: string }
  // O Banco não tem exercícios que bastem para o local e o nível: `dias` são os das
  // sessões menores do que o tempo permite; `grupos`, os grandes sem exercício algum.
  | {
      readonly tipo: "treino-poucas-opcoes"; readonly dias: readonly DiaDaSemana[]
      readonly grupos: readonly GrupoMuscular[]; readonly texto: string
    }
  // Sempre que há restrição: o filtro ajuda, não garante.
  | { readonly tipo: "restricoes-ativas"; readonly texto: string }
  // A restrição deixou uma ou mais Refeições sem Opção, e elas saíram do dia.
  | { readonly tipo: "refeicao-sem-opcao"; readonly dias: readonly DiaDaSemana[]; readonly refeicoes: readonly string[]; readonly texto: string }
  // Vegetariano com proteína abaixo do piso do Motor (95% da meta).
  | { readonly tipo: "proteina-vegetariano"; readonly dias: readonly DiaDaSemana[]; readonly texto: string }
  // Informativo: proteína estimada do dia da Refeição Livre abaixo do mesmo piso.
  | { readonly tipo: "proteina-refeicao-livre"; readonly dias: readonly DiaDaSemana[]; readonly texto: string }
  // Kcal fora de ±3% da meta mesmo com a porção no limite. O dia da Refeição
  // Livre tem aviso próprio, com `refeicao_livre`.
  | {
      readonly tipo: "meta-nao-cabe"; readonly sentido: "abaixo" | "acima"; readonly dias: readonly DiaDaSemana[]
      readonly refeicao_livre?: true; readonly texto: string
    }

const NOME_DO_DIA: Readonly<Record<DiaDaSemana, string>> = {
  Segunda: "segunda", Terca: "terça", Quarta: "quarta", Quinta: "quinta",
  Sexta: "sexta", Sabado: "sábado", Domingo: "domingo",
}
const SEMANA = Object.keys(NOME_DO_DIA) as DiaDaSemana[]

const noDia = (dia: DiaDaSemana) => `${dia === "Sabado" || dia === "Domingo" ? "no" : "na"} ${NOME_DO_DIA[dia]}`

const listar = (nomes: readonly string[]) =>
  nomes.length < 2 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`

const quando = (dias: readonly DiaDaSemana[]) =>
  dias.length === 7 ? "todos os dias" : listar(dias.map(d => NOME_DO_DIA[d]))

const diasDe = (perfis: readonly { readonly dias: readonly DiaDaSemana[] }[]) =>
  SEMANA.filter(d => perfis.some(p => p.dias.includes(d)))

const proteinaDo = (perfil: PerfilDeRefeicao) =>
  perfil.refeicoes.reduce((soma, r) => soma + r.opcoes[0].macros.proteina_g, 0)

// Ajustes de segurança na meta: saem com ou sem Rotina informada.
export function avisosDaMeta({ pedido, nutricao }: {
  readonly pedido: ObjetivoDePlano
  readonly nutricao: ResultadoNutricional
}): readonly AvisoDaGeracao[] {
  const avisos: AvisoDaGeracao[] = []
  if (nutricao.objetivo !== pedido) {
    avisos.push({
      tipo: "objetivo-ajustado",
      texto: `O app não gera Cutting para menores de ${MAIORIDADE} anos. Seu plano usa o objetivo Manutenção, ` +
        "sem déficit de calorias. Para outro objetivo, procure acompanhamento profissional.",
    })
  }
  if (nutricao.no_piso) {
    // O piso pode ficar acima do gasto estimado: aí não resta déficit nenhum.
    const mais = nutricao.kcal_meta < nutricao.tdee_kcal ? "um déficit maior" : "uma meta menor"
    avisos.push({
      tipo: "meta-no-piso",
      texto: `Sua meta foi ajustada ao mínimo do app (${nutricao.kcal_meta.toLocaleString("pt-BR")} kcal); ` +
        `para ${mais}, procure acompanhamento profissional.`,
    })
  }
  return avisos
}

// Os grupos que têm de aparecer toda semana (ADR-0030).
const GRUPOS_GRANDES: Readonly<Partial<Record<GrupoMuscular, string>>> = {
  Peito: "peito", Costas: "costas", Ombros: "ombros", Quadriceps: "quadríceps", Isquiotibiais: "isquiotibiais",
}
const GRUPO_PRINCIPAL = new Map(BANCO_EXERCICIOS.map(e => [e.id, e.grupos_musculares[0]]))

// Os avisos da divisão de treino. `sessoes` são as que criarDivisao montou.
export function avisosDoTreino({ rotina, menor, sessoes }: {
  readonly rotina: Pick<RotinaInformada, "treino">
  readonly menor: boolean
  readonly sessoes: readonly SessaoTreino[]
}): readonly AvisoDaGeracao[] {
  if (sessoes.length === 0) return []
  const avisos: AvisoDaGeracao[] = []
  const treino = treinoDaRotina(rotina)

  if (sessoes.length === 7) {
    // Com pouco tempo, os outros treinos têm tantos exercícios quanto o de abdômen.
    const tamanhos = sessoes.map(s => s.slots.length).sort((a, b) => a - b)
    const curto = tamanhos[0] < tamanhos[1] ? "mais curto, só de abdômen" : "só de abdômen"
    avisos.push({
      tipo: "treino-sem-descanso",
      texto: `Você escolheu treinar todos os dias: a semana fica sem dia de descanso, e um dos treinos é ${curto}. ` +
        "Se preferir um dia livre, escolha menos dias.",
    })
  }

  if (menor && treino.experiencia === "avancado") {
    avisos.push({
      tipo: "treino-ajustado-idade",
      texto: `Para menores de ${MAIORIDADE} anos, o app usa só exercícios dos níveis iniciante e intermediário. ` +
        "Para outro treino, procure um profissional de educação física.",
    })
  }

  const naSemana = new Set(sessoes.flatMap(s => s.slots.flatMap(slot => slot.opcoes.map(o => GRUPO_PRINCIPAL.get(o.exercicio_id)))))
  const noBanco = new Set(exerciciosDisponiveis({ treino, menor }).map(e => e.grupos_musculares[0]))
  const ausentes = (Object.keys(GRUPOS_GRANDES) as GrupoMuscular[]).filter(g => !naSemana.has(g))
  const nomes = (grupos: readonly GrupoMuscular[]) => listar(grupos.map(g => GRUPOS_GRANDES[g]!))

  const naoCouberam = ausentes.filter(g => noBanco.has(g))
  if (naoCouberam.length > 0) {
    const treinos = sessoes.length === 1 ? "1 treino" : `${sessoes.length} treinos`
    avisos.push({
      tipo: "treino-grupo-ausente", grupos: naoCouberam,
      texto: `Com ${treinos} de cerca de ${treino.tempo_min} min por semana, não coube exercício para ` +
        `${nomes(naoCouberam)}. Mais tempo ou mais um dia abre espaço.`,
    })
  }

  const semExercicio = ausentes.filter(g => !noBanco.has(g))
  const curtas = sessoes.filter(s => s.slots.length < exerciciosEsperados(s, treino.tempo_min))
  if (curtas.length > 0 || semExercicio.length > 0) {
    const quantos = (n: number) => n === 0 ? "nenhum exercício" : n === 1 ? "1 exercício" : `${n} exercícios`
    const lista = listar(curtas.map(s => `${NOME_DO_DIA[s.dia_da_semana]} (${quantos(s.slots.length)})`))
    const dosDias = curtas.length === 0 ? ""
      : curtas.length === 1 ? ` Ficou menor o treino de ${lista}.` : ` Ficaram menores os treinos de ${lista}.`
    const dosGrupos = semExercicio.length > 0 ? ` Falta exercício para ${nomes(semExercicio)}.` : ""
    avisos.push({
      tipo: "treino-poucas-opcoes", dias: curtas.map(s => s.dia_da_semana), grupos: semExercicio,
      texto: `Ainda temos poucos exercícios para o local e a experiência que você escolheu.${dosDias}${dosGrupos}`,
    })
  }

  return avisos
}

export function calcularAvisos({ rotina, menor, moldes, plano }: {
  readonly rotina: RotinaInformada
  readonly menor: boolean
  readonly moldes: readonly Molde[]
  readonly plano: ConteudoDoPlano
}): readonly AvisoDaGeracao[] {
  const avisos = [...avisosDoTreino({ rotina, menor, sessoes: plano.sessoes_treino })]
  const perfis = plano.perfis_refeicao

  if (rotina.restricoes?.length) {
    const livre = rotina.refeicoes_livres?.length ? " A Refeição Livre não passa por esse filtro." : ""
    avisos.push({
      tipo: "restricoes-ativas",
      texto: "O cardápio evita as opções marcadas com o que você pediu para evitar. Isso ajuda, mas não é " +
        "garantia: pode haver traços, e os ingredientes mudam de marca para marca. Confira os rótulos. " +
        `Em caso de alergia, consulte um profissional de saúde antes de seguir o cardápio.${livre}`,
    })
  }

  // O Perfil de Dia tem a posição do Molde de que saiu.
  const semOpcao = moldes.flatMap((molde, i) => {
    const nomes = molde.slots.filter(s => !perfis[i].refeicoes.some(r => r.id === s.id)).map(s => s.nome)
    return nomes.length > 0 ? [{ dias: molde.dias, nomes }] : []
  })
  if (semOpcao.length > 0) {
    const dias = diasDe(semOpcao)
    const refeicoes = [...new Set(semOpcao.flatMap(s => s.nomes))]
    avisos.push({
      tipo: "refeicao-sem-opcao", dias, refeicoes,
      texto: `Ainda não temos opção para ${listar(refeicoes)} com o que você pediu para evitar. ` +
        `O cardápio ficou sem ${refeicoes.length > 1 ? "essas refeições" : "essa refeição"} (${quando(dias)}).`,
    })
  }

  // O dia da Refeição Livre tem avisos próprios, no fim: os macros dela são uma
  // estimativa, e o texto precisa dizer isso.
  const diaLivre = (p: PerfilDeRefeicao) => rotina.refeicoes_livres?.some(l => p.dias.includes(l.dia)) ?? false
  const medidos = perfis.filter(p => !diaLivre(p))

  if (rotina.restricoes?.includes("carne")) {
    const meta = plano.meta_proteina_diaria_g
    const baixos = medidos.filter(p => 100 * proteinaDo(p) < PISO_PROTEINA_PCT * meta)
    if (baixos.length > 0) {
      const dias = diasDe(baixos)
      avisos.push({
        tipo: "proteina-vegetariano", dias,
        texto: `O cardápio vegetariano fica até ${meta - Math.min(...baixos.map(proteinaDo))} g abaixo da ` +
          `sua meta de proteína, que é de ${meta} g (${quando(dias)}). ` +
          "Ainda temos poucas opções vegetarianas com mais proteína.",
      })
    }
  }

  const n = rotina.refeicoes_por_dia
  const dicaPara = (sentido: "abaixo" | "acima") => {
    if (sentido === "abaixo") return n < 6 ? " Aumentar o número de refeições pode ajudar." : ""
    return n > 3 ? " Diminuir o número de refeições pode ajudar." : ""
  }
  const em10 = (kcal: number) => Math.round(kcal / 10) * 10
  for (const sentido of ["abaixo", "acima"] as const) {
    const fora = medidos.flatMap(p => {
      const d = desvioDoDia(p.refeicoes, plano.meta_calorica_diaria)
      return d.fora_da_tolerancia && d.desvio_kcal < 0 === (sentido === "abaixo")
        ? [{ dias: p.dias, kcal: Math.abs(d.desvio_kcal) }]
        : []
    })
    if (fora.length === 0) continue
    const dias = diasDe(fora)
    const kcal = em10(Math.max(...fora.map(f => f.kcal)))
    avisos.push({
      tipo: "meta-nao-cabe", sentido, dias,
      texto: `Sua meta de calorias não cabe em ${n} refeições: o cardápio fica até ${kcal} kcal ` +
        `${sentido} dela (${quando(dias)}).${dicaPara(sentido)}`,
    })
  }

  for (const { dia, refeicao = "almoco" } of rotina.refeicoes_livres ?? []) {
    const perfil = perfis.find(p => p.dias.includes(dia))!
    const d = desvioDoDia(perfil.refeicoes, plano.meta_calorica_diaria)
    if (d.fora_da_tolerancia) {
      const sentido = d.desvio_kcal < 0 ? "abaixo" : "acima"
      const estimada = perfil.refeicoes.find(r => r.id === refeicao)!.opcoes[0].macros.kcal
      avisos.push({
        tipo: "meta-nao-cabe", sentido, dias: [dia], refeicao_livre: true,
        texto: `Sua meta de calorias não cabe ${noDia(dia)} com a Refeição Livre no ` +
          `${refeicao === "jantar" ? "jantar" : "almoço"}, que o app estima em ${estimada} kcal: o cardápio fica ` +
          `cerca de ${em10(Math.abs(d.desvio_kcal))} kcal ${sentido} dela.${dicaPara(sentido)}`,
      })
    }

    const proteina = proteinaDo(perfil)
    if (100 * proteina < PISO_PROTEINA_PCT * plano.meta_proteina_diaria_g) {
      avisos.push({
        tipo: "proteina-refeicao-livre", dias: [dia],
        texto: `O app estima os valores da Refeição Livre de ${NOME_DO_DIA[dia]}: a proteína desse dia pode ficar ` +
          `abaixo da sua meta (cerca de ${proteina} g de ${plano.meta_proteina_diaria_g} g).`,
      })
    }
  }

  return avisos
}
