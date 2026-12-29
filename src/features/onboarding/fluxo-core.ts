// Onboarding por passos (ADR-0033) — núcleo puro: o rascunho, os passos, a validação
// de cada um e o que vai para o Motor. Sem React, sem persistência, sem DOM.
//
// O rascunho só existe na memória: nada daqui é gravado antes da revisão.

import type {
  DiaDaSemana, FatorAtividade, LocalDeTreino, NivelDeExperiencia, ObjetivoDePlano, RefeicoesPorDia, RotinaDesejada,
  RotinaDeTreino, TempoDeTreino, Usuario,
} from "@/types"
import { criarMolde } from "@/banco-opcoes"
import { IDADE_MINIMA, MAIORIDADE } from "@/motor-geracao"
import { temVigiliaMinima, treinosForaDoPeriodo } from "@/dominio/rotina-informada"
import { DIA_ABREVIADO, OBJETIVO_LABEL, ORDEM_DIAS } from "@/features/perfil/perfil-core"
import { LOCAL_LABEL, NIVEL_LABEL, type LinhaDoResumo } from "@/features/rotina-informada/rotina-informada-core"
import { validarHorario } from "@/features/semana/atividade-livre-core"
import { definirTreinoNaRotina, treinoNaRotina } from "@/features/semana/rotina-core"
import {
  FATOR_LABEL, FORMULARIO_VAZIO, comHorarioDeTreino, construirUsuarioEPlano, validarFormulario,
  type DepsConstrucao, type FormularioBruto,
} from "./onboarding-core"

// ─── Rascunho ────────────────────────────────────────────────────────────────

export interface Rascunho {
  readonly form: FormularioBruto
  readonly dias: readonly DiaDaSemana[]
  /** O gesto "Não vou treinar agora": zero dias não pode ser esquecimento. */
  readonly semTreino: boolean
  readonly tempo: TempoDeTreino
  readonly experiencia: NivelDeExperiencia | null
  readonly local: LocalDeTreino
  readonly acordar: string
  readonly dormir: string
  readonly refeicoes: RefeicoesPorDia
  /** Início do treino, "HH:MM"; vazio = não informado. */
  readonly horarioTreino: string
  readonly variaPorDia: boolean
  readonly horariosPorDia: Readonly<Partial<Record<DiaDaSemana, string>>>
}

export const RASCUNHO_INICIAL: Rascunho = {
  form: FORMULARIO_VAZIO,
  dias: [], semTreino: false,
  tempo: 60, experiencia: null, local: "academia",
  acordar: "07:00", dormir: "23:00", refeicoes: 4,
  horarioTreino: "", variaPorDia: false, horariosPorDia: {},
}

export const horarioDoDia = (r: Rascunho, dia: DiaDaSemana) =>
  r.variaPorDia ? (r.horariosPorDia[dia] ?? "") : r.horarioTreino

// Marcar um dia desfaz o "Não vou treinar agora", e vice-versa.
export const marcarDias = (r: Rascunho, dias: readonly DiaDaSemana[]): Rascunho => ({ ...r, dias, semTreino: false })
export const marcarSemTreino = (r: Rascunho, semTreino: boolean): Rascunho =>
  ({ ...r, semTreino, dias: semTreino ? [] : r.dias })

// Ao abrir os campos por dia, o horário já digitado vale para os que estão vazios.
export const marcarVariaPorDia = (r: Rascunho, variaPorDia: boolean): Rascunho => ({
  ...r,
  variaPorDia,
  horariosPorDia: variaPorDia
    ? { ...r.horariosPorDia, ...Object.fromEntries(r.dias.map((d) => [d, r.horariosPorDia[d] || r.horarioTreino])) }
    : r.horariosPorDia,
})

const menor = (r: Rascunho) => {
  const idade = Number(r.form.idade)
  return idade >= IDADE_MINIMA && idade < MAIORIDADE
}
export const avisaCutting = (r: Rascunho) => menor(r) && r.form.objetivo === "Cutting"
export const avisaAvancado = (r: Rascunho) => menor(r) && r.experiencia === "avancado"

// ─── Passos ──────────────────────────────────────────────────────────────────

export type IdPasso = "voce" | "objetivo" | "dias" | "treino" | "horarios" | "revisao"

export type CampoDoFluxo =
  | keyof FormularioBruto | "dias" | "experiencia" | "acordar" | "dormir" | "horarioTreino" | `treino-${DiaDaSemana}`

export type ErrosDoPasso = Readonly<Partial<Record<CampoDoFluxo, string>>>

export interface Passo {
  readonly id: IdPasso
  readonly titulo: string
  /** Só o que o passo mostra. */
  readonly validar: (r: Rascunho) => ErrosDoPasso
  /** Verdadeiro = não se aplica a esta pessoa. */
  readonly pular?: (r: Rascunho) => boolean
  /** O que o passo coletou, para a revisão. */
  readonly resumir?: (r: Rascunho) => readonly LinhaDoResumo[]
}

function errosDoFormulario(r: Rascunho, campos: readonly (keyof FormularioBruto)[]): ErrosDoPasso {
  const lido = validarFormulario(r.form)
  if (lido.ok) return {}
  return Object.fromEntries(campos.flatMap((c) => (lido.erros[c] ? [[c, lido.erros[c]]] : [])))
}

function validarVoce(r: Rascunho): ErrosDoPasso {
  const erros = errosDoFormulario(r, ["nome", "sexo", "idade", "peso_kg", "altura_cm"])
  const idade = r.form.idade.trim()
  return /^\d+$/.test(idade) && Number(idade) < IDADE_MINIMA
    ? { ...erros, idade: `O Kinetic gera planos a partir de ${IDADE_MINIMA} anos.` }
    : erros
}

function validarHorarios(r: Rascunho): ErrosDoPasso {
  const erros: Partial<Record<CampoDoFluxo, string>> = {}
  const acordar = validarHorario(r.acordar)
  const dormir = validarHorario(r.dormir)
  if (acordar) erros.acordar = acordar
  if (dormir) erros.dormir = dormir
  if (acordar || dormir) return erros
  if (!temVigiliaMinima(r)) return { dormir: "Deixe ao menos 12 horas entre acordar e dormir." }

  for (const dia of r.dias) {
    const horario = horarioDoDia(r, dia)
    if (!horario) continue // opcional
    const campo = r.variaPorDia ? (`treino-${dia}` as const) : "horarioTreino"
    const formato = validarHorario(horario)
    const treinos = [{ dia_da_semana: dia, horario, duracao_min: r.tempo }]
    if (formato) erros[campo] = formato
    else if (treinosForaDoPeriodo({ dias_treino: r.dias, acordar: r.acordar, dormir: r.dormir }, { treinos }).length > 0) {
      erros[campo] = `Fora do período entre acordar (${r.acordar}) e dormir (${r.dormir}). Ajuste este horário ou um dos dois.`
    }
  }
  return erros
}

const abreviar = (dias: readonly DiaDaSemana[]) =>
  ORDEM_DIAS.filter((d) => dias.includes(d)).map((d) => DIA_ABREVIADO[d]).join(" · ")

function resumirHorarioDoTreino(r: Rascunho): readonly LinhaDoResumo[] {
  if (r.dias.length === 0) return []
  const horarios = ORDEM_DIAS.filter((d) => r.dias.includes(d)).map((d) => [d, horarioDoDia(r, d)] as const)
  const iguais = horarios.every(([, h]) => h === horarios[0][1])
  const valor = iguais
    ? horarios[0][1] || "Não informado"
    : horarios.map(([d, h]) => `${DIA_ABREVIADO[d]} ${h || "não informado"}`).join(" · ")
  return [{ rotulo: "Treino", valor }]
}

// Na ordem da tela. Um passo novo entra aqui e em TelaDoPasso: a barra, o voltar, a
// revisão e as guardas saem desta lista.
export const PASSOS: readonly Passo[] = [
  {
    id: "voce", titulo: "Sobre você", validar: validarVoce,
    resumir: ({ form }) => [
      { rotulo: "Nome", valor: form.nome.trim() },
      { rotulo: "Sexo", valor: form.sexo === "F" ? "Feminino" : "Masculino" },
      { rotulo: "Idade", valor: `${form.idade.trim()} anos` },
      { rotulo: "Peso", valor: `${form.peso_kg.trim().replace(".", ",")} kg` },
      { rotulo: "Altura", valor: `${form.altura_cm.trim().replace(".", ",")} cm` },
    ],
  },
  {
    id: "objetivo", titulo: "Objetivo e atividade",
    validar: (r) => errosDoFormulario(r, ["objetivo", "fator_atividade"]),
    resumir: ({ form }) => [
      { rotulo: "Objetivo", valor: OBJETIVO_LABEL[form.objetivo as ObjetivoDePlano] },
      { rotulo: "Atividade", valor: FATOR_LABEL[form.fator_atividade as FatorAtividade] },
    ],
  },
  {
    id: "dias", titulo: "Dias de treino",
    validar: (r) => (r.dias.length > 0 || r.semTreino ? {} : { dias: "Marque os dias ou “Não vou treinar agora”." }),
    resumir: (r) => [{ rotulo: "Treino", valor: r.dias.length > 0 ? abreviar(r.dias) : "Nenhum dia" }],
  },
  {
    id: "treino", titulo: "Como você treina",
    pular: (r) => r.semTreino,
    validar: (r) => (r.experiencia ? {} : { experiencia: "Selecione a experiência." }),
    resumir: (r) => [
      { rotulo: "Tempo", valor: `${r.tempo} min` },
      { rotulo: "Experiência", valor: r.experiencia ? NIVEL_LABEL[r.experiencia] : "" },
      { rotulo: "Local", valor: LOCAL_LABEL[r.local] },
    ],
  },
  {
    id: "horarios", titulo: "Horários", validar: validarHorarios,
    resumir: (r) => [
      { rotulo: "Acordar e dormir", valor: `${r.acordar} às ${r.dormir}` },
      { rotulo: "Refeições", valor: `${r.refeicoes} por dia` },
      ...resumirHorarioDoTreino(r),
    ],
  },
  { id: "revisao", titulo: "Revisão", validar: () => ({}) },
]

const seguidos = (r: Rascunho) => PASSOS.filter((p) => !p.pular?.(r))

export const temErros = (erros: ErrosDoPasso) => Object.keys(erros).length > 0

export function passoSeguinte(r: Rascunho, id: IdPasso): Passo | null {
  const lista = seguidos(r)
  return lista[lista.findIndex((p) => p.id === id) + 1] ?? null
}

export function passoAnterior(r: Rascunho, id: IdPasso): Passo | null {
  const lista = seguidos(r)
  return lista[lista.findIndex((p) => p.id === id) - 1] ?? null
}

/** O primeiro passo antes de `ate` que ainda não dá para continuar. */
export function primeiroPendente(r: Rascunho, ate: IdPasso): Passo | null {
  const antes = PASSOS.slice(0, PASSOS.findIndex((p) => p.id === ate))
  return antes.find((p) => !p.pular?.(r) && temErros(p.validar(r))) ?? null
}

/** O passo a mostrar para o que está no endereço. Sem os anteriores respondidos
 *  (recarregar a página perde o rascunho), volta ao primeiro que falta. */
export function resolverPasso(r: Rascunho, pedido: string | null): Passo {
  const passo = PASSOS.find((p) => p.id === pedido) ?? PASSOS[0]
  const pendente = primeiroPendente(r, passo.id)
  if (pendente) return pendente
  return passo.pular?.(r) ? PASSOS.slice(PASSOS.indexOf(passo)).find((p) => !p.pular?.(r))! : passo
}

/** Posição na lista inteira: o total não muda quando um passo é pulado. */
export const posicaoDoPasso = (id: IdPasso) => ({ numero: PASSOS.findIndex((p) => p.id === id) + 1, total: PASSOS.length })

// ─── Rotina ──────────────────────────────────────────────────────────────────

/** A Rotina de treino com os horários informados. A duração já gravada de um dia fica;
 *  a de um dia novo é o tempo por treino. Dias fora da rotina ficam como estão. */
export function agendaDoRascunho(r: Rascunho, atual?: RotinaDeTreino): RotinaDeTreino | undefined {
  const deFora: RotinaDeTreino = { treinos: (atual?.treinos ?? []).filter((t) => !r.dias.includes(t.dia_da_semana)) }
  const agenda = r.dias.reduce((soma, dia) => {
    const horario = horarioDoDia(r, dia)
    if (!horario) return soma
    const duracao_min = treinoNaRotina(atual, dia)?.duracao_min ?? r.tempo
    return definirTreinoNaRotina(soma, { dia_da_semana: dia, horario, duracao_min })
  }, deFora)
  return agenda.treinos.length > 0 || atual ? agenda : undefined
}

// O fluxo ainda não pergunta restrições, suplementos nem Refeição Livre: ausentes, a
// menos que o Usuario já os tenha. Zero dias: sem os dados de treino, que não foram pedidos.
export function rotinaDoRascunho(r: Rascunho, atual?: RotinaDesejada): RotinaDesejada {
  const { restricoes, suplementos, refeicoes_livres } = atual ?? {}
  return {
    dias_treino: ORDEM_DIAS.filter((d) => r.dias.includes(d)),
    refeicoes_por_dia: r.refeicoes,
    acordar: r.acordar,
    dormir: r.dormir,
    ...(r.dias.length > 0 && r.experiencia && { treino: { tempo_min: r.tempo, experiencia: r.experiencia, local: r.local } }),
    ...(restricoes && { restricoes }),
    ...(suplementos && { suplementos }),
    ...(refeicoes_livres && { refeicoes_livres }),
  }
}

export interface DiaProposto {
  readonly dias: string
  readonly refeicoes: readonly { readonly nome: string; readonly horario: string }[]
}

/** Os horários das refeições que o Motor vai usar; null = os horários têm erro. */
export function horariosPropostos(r: Rascunho): readonly DiaProposto[] | null {
  if (temErros(validarHorarios(r))) return null
  const moldes = criarMolde(comHorarioDeTreino(rotinaDoRascunho(r), agendaDoRascunho(r)))
  return moldes.map(({ dias, slots }) => ({
    dias: dias.length === 7 ? "Todos os dias" : abreviar(dias),
    refeicoes: slots.map(({ nome, horario }) => ({ nome, horario })),
  }))
}

// ─── Geração ─────────────────────────────────────────────────────────────────

/** Usuario, Plano e avisos do rascunho completo. O primeiro uso sempre envia a
 *  rotina ao Motor (ADR-0029, decisão 2). */
export function gerarDoRascunho(r: Rascunho, deps: DepsConstrucao, atual: Usuario | null) {
  const lido = validarFormulario(r.form)
  if (!lido.ok) throw new Error("Onboarding: rascunho incompleto.")
  return construirUsuarioEPlano(
    lido.valor, deps, atual, rotinaDoRascunho(r, atual?.rotina_informada), agendaDoRascunho(r, atual?.rotina_treino),
  )
}
