// Atividade livre (ADR-0023) — núcleo puro do formulário e da apresentação.
// Sem React, sem persistência, sem relógio (o instante vem por parâmetro).
//
// O formulário guarda texto (o que os campos devolvem) e só vira AtividadeLivre
// depois de validado; montarAtividade devolve os erros por campo em vez de
// lançar, para o painel mostrá-los ao lado de cada controle.

import {
  DURACAO_MIN_MAXIMA, DURACAO_MIN_MINIMA, NOME_OUTRA_MAX,
  type AtividadeLivre, type AtividadeLivreId, type ISODate, type ISOTimestamp,
  type TipoAtividadeFixo, type TipoAtividadeLivre, type UsuarioId,
} from "@/types"
import { parseDataISO } from "@/features/calendario/calendario-core"

export type TipoNoFormulario = TipoAtividadeFixo | "Outra"

// Ordem e rótulos dos chips do painel (design da Semana).
export const TIPOS_ATIVIDADE: readonly { readonly id: TipoNoFormulario; readonly rotulo: string }[] = [
  { id: "JiuJitsu", rotulo: "Jiu-jítsu" },
  { id: "Corrida", rotulo: "Corrida" },
  { id: "Caminhada", rotulo: "Caminhada" },
  { id: "Futebol", rotulo: "Futebol" },
  { id: "Natacao", rotulo: "Natação" },
  { id: "Outra", rotulo: "Outra" },
]

const ROTULO_FIXO: Record<TipoAtividadeFixo, string> = {
  JiuJitsu: "Jiu-jítsu",
  Corrida: "Corrida",
  Caminhada: "Caminhada",
  Futebol: "Futebol",
  Natacao: "Natação",
}

// "Jiu-jítsu", ou o nome dado em "Outra".
export function rotuloDaAtividade(atividade: TipoAtividadeLivre): string {
  return atividade.tipo === "Outra" ? atividade.nome : ROTULO_FIXO[atividade.tipo]
}

// ─── Campos compartilhados (também usados pelo painel "Horário do treino") ────

export function validarHorario(texto: string): string | null {
  if (!texto) return "Informe a hora."
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(texto) ? null : "Use o formato HH:MM."
}

// Minutos inteiros entre os limites do schema; devolve o número ou o erro.
export function lerDuracao(texto: string): { minutos: number } | { erro: string } {
  const t = texto.trim()
  if (!t) return { erro: "Informe a duração." }
  if (!/^\d+$/.test(t)) return { erro: "Use minutos inteiros." }
  const minutos = Number(t)
  if (minutos < DURACAO_MIN_MINIMA || minutos > DURACAO_MIN_MAXIMA) {
    return { erro: `Entre ${DURACAO_MIN_MINIMA} e ${DURACAO_MIN_MAXIMA} minutos.` }
  }
  return { minutos }
}

// ─── Formulário ───────────────────────────────────────────────────────────────

export interface FormAtividade {
  readonly tipo: TipoNoFormulario | null
  readonly nome: string      // só vale para "Outra"
  readonly data: string      // "YYYY-MM-DD" (input date)
  readonly horario: string   // "HH:MM" (input time)
  readonly duracao: string   // minutos, como texto
}

export type CampoAtividade = "tipo" | "nome" | "data" | "horario" | "duracao"
export type ErrosAtividade = Partial<Record<CampoAtividade, string>>

export const DURACAO_PADRAO_MIN = 60

// Painel novo: nenhum tipo escolhido, o dia selecionado, hora em branco
// (obrigatória) e 60 minutos.
export function formNovo(data: ISODate): FormAtividade {
  return { tipo: null, nome: "", data, horario: "", duracao: String(DURACAO_PADRAO_MIN) }
}

export function formDeAtividade(a: AtividadeLivre): FormAtividade {
  return {
    tipo: a.atividade.tipo,
    nome: a.atividade.tipo === "Outra" ? a.atividade.nome : "",
    data: a.data,
    horario: a.horario,
    duracao: String(a.duracao_min),
  }
}

export interface IdentidadeNova {
  readonly id: AtividadeLivreId
  readonly usuario_id: UsuarioId
}

export type ResultadoAtividade =
  | { readonly ok: true; readonly atividade: AtividadeLivre }
  | { readonly ok: false; readonly erros: ErrosAtividade }

// Valida o formulário e monta a AtividadeLivre. Nova: criado_em = agora e
// editado_em nulo. Edição: mantém id, usuario_id e criado_em da existente e
// carimba editado_em (ADR-0008).
export function montarAtividade(
  form: FormAtividade,
  origem: { readonly nova: IdentidadeNova } | { readonly existente: AtividadeLivre },
  agora: Date,
): ResultadoAtividade {
  const erros: ErrosAtividade = {}

  if (!form.tipo) erros.tipo = "Escolha o tipo de atividade."
  const nome = form.nome.trim()
  if (form.tipo === "Outra") {
    if (!nome) erros.nome = "Dê um nome à atividade."
    else if (nome.length > NOME_OUTRA_MAX) erros.nome = `No máximo ${NOME_OUTRA_MAX} caracteres.`
  }

  const data = parseDataISO(form.data)
  if (!data) erros.data = "Escolha um dia válido."

  const erroHora = validarHorario(form.horario)
  if (erroHora) erros.horario = erroHora

  const duracao = lerDuracao(form.duracao)
  if ("erro" in duracao) erros.duracao = duracao.erro

  if (Object.keys(erros).length > 0 || !form.tipo || !data || "erro" in duracao) {
    return { ok: false, erros }
  }

  const atividade: TipoAtividadeLivre =
    form.tipo === "Outra" ? { tipo: "Outra", nome } : { tipo: form.tipo }
  const instante = agora.toISOString() as ISOTimestamp
  const base =
    "nova" in origem
      ? { id: origem.nova.id, usuario_id: origem.nova.usuario_id, criado_em: instante, editado_em: null }
      : {
          id: origem.existente.id,
          usuario_id: origem.existente.usuario_id,
          criado_em: origem.existente.criado_em,
          editado_em: instante,
        }

  return {
    ok: true,
    atividade: { ...base, data, atividade, horario: form.horario, duracao_min: duracao.minutos },
  }
}

// Por data e, no mesmo dia, por horário.
export function ordenarAtividades(atividades: readonly AtividadeLivre[]): AtividadeLivre[] {
  return [...atividades].sort((a, b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario))
}
