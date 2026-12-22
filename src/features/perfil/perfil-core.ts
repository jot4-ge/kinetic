// Núcleo puro do Perfil — sem React, sem persistência, sem DOM.
//
// O bloco de identidade só FORMATA dados já persistidos (Usuario + Plano
// Ativo) — não coleta nada novo. `formatarDataCurta` vem de historico-core:
// mesma gramática de data em toda a UI, não uma segunda convenção.

import type { DiaDaSemana, ISODate, ObjetivoDePlano, RotinaDeTreino, TreinoNaRotina } from "@/types"
import { formatarDataCurta } from "@/features/historico/historico-core"

export const OBJETIVO_LABEL: Record<ObjetivoDePlano, string> = {
  Cutting: "Cutting",
  Manutencao: "Manutenção",
  Bulk: "Bulk",
  Recomposicao: "Recomposição",
}

// Dias corridos entre duas ISODate (0 quando `ate` é o próprio `de`). Mesmo
// cuidado de fuso de src/utils/data.ts: construtor NUMÉRICO local, nunca
// new Date(iso) — que parseia como UTC e, em fusos negativos, erra o dia.
export function diasEntre(de: ISODate, ate: ISODate): number {
  const [anoDe, mesDe, diaDe] = de.split("-").map(Number)
  const [anoAte, mesAte, diaAte] = ate.split("-").map(Number)
  const t1 = new Date(anoDe, mesDe - 1, diaDe).getTime()
  const t2 = new Date(anoAte, mesAte - 1, diaAte).getTime()
  return Math.round((t2 - t1) / 86_400_000)
}

// "desde 6 jul 2026 · 24 dias" — a legenda sob o objetivo em destaque, no
// bloco de identidade. Singular sem "1" solto seria mais bonito, mas contagem
// é dado: numeral, sempre (mesma régua de formatarContagemEras).
export function formatarDesde(inicio: ISODate, hoje: ISODate): string {
  const dias = diasEntre(inicio, hoje)
  const rotuloDias = dias === 1 ? "1 dia" : `${dias} dias`
  return `desde ${formatarDataCurta(inicio)} · ${rotuloDias}`
}

// ─── Jornada e Plano atual (fase 6a) ────────────────────────────────────────

// Dias de uso: corridos, contando o dia inicial e o de hoje (6 jul → 11 dez =
// 159). Antes do início (relógio atrasado) não fica negativo.
export function diasDeUso(inicio: ISODate, hoje: ISODate): number {
  return Math.max(diasEntre(inicio, hoje) + 1, 0)
}

export function formatarDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`
}

// "6 jul" no ano corrente, "6 jul 2025" em outro ano: a data curta do Plano
// atual e da lista de Eras, onde o ano quase sempre é o de hoje.
export function formatarDataSemAnoAtual(iso: ISODate, hoje: ISODate): string {
  const completa = formatarDataCurta(iso)
  return iso.slice(0, 4) === hoje.slice(0, 4) ? completa.replace(/ \d{4}$/, "") : completa
}

// Início da jornada: a vigência do primeiro Plano (o mais antigo), a mesma
// data de "Sua jornada" nas Eras. null sem nenhum Plano.
export function inicioDaJornada(planos: readonly { vigencia: { inicio: ISODate } }[]): ISODate | null {
  return planos.reduce<ISODate | null>((min, p) => (min === null || p.vigencia.inicio < min ? p.vigencia.inicio : min), null)
}

// ─── Iniciais do avatar ─────────────────────────────────────────────────────
// Primeira letra do primeiro e do último nome, em maiúscula, com acento
// ("Átila de Souza" → "ÁS"). Partículas (de, da, do, das, dos, e) não contam.
// Um nome só → uma letra; vazio → null (o avatar volta ao ícone).

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e", "d'"])

export function iniciais(nome: string): string | null {
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((p) => p !== "" && !PARTICULAS.has(p.toLocaleLowerCase("pt-BR")))
  if (partes.length === 0) return null
  const letra = (p: string) => (Array.from(p)[0] ?? "").toLocaleUpperCase("pt-BR")
  return partes.length === 1 ? letra(partes[0]) : letra(partes[0]) + letra(partes[partes.length - 1])
}

// ─── Rotina de treino no Perfil ─────────────────────────────────────────────
// Os dias de treino vêm do Plano ativo; a Rotina (ADR-0021) só dá horário e
// duração. Dias da Rotina que não são de treino no Plano atual ficam de fora
// do resumo (os dados não são tocados).

export const ORDEM_DIAS: readonly DiaDaSemana[] = [
  "Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado",
]

export const DIA_ABREVIADO: Record<DiaDaSemana, string> = {
  Domingo: "Dom", Segunda: "Seg", Terca: "Ter", Quarta: "Qua", Quinta: "Qui", Sexta: "Sex", Sabado: "Sáb",
}

export const DIA_LETRA: Record<DiaDaSemana, string> = {
  Domingo: "D", Segunda: "S", Terca: "T", Quarta: "Q", Quinta: "Q", Sexta: "S", Sabado: "S",
}

export const DIA_NOME: Record<DiaDaSemana, string> = {
  Domingo: "Domingo", Segunda: "Segunda-feira", Terca: "Terça-feira", Quarta: "Quarta-feira",
  Quinta: "Quinta-feira", Sexta: "Sexta-feira", Sabado: "Sábado",
}

export function diasDeTreinoDoPlano(sessoes: readonly { dia_da_semana: DiaDaSemana }[]): DiaDaSemana[] {
  const dias = new Set(sessoes.map((s) => s.dia_da_semana))
  return ORDEM_DIAS.filter((d) => dias.has(d))
}

// Linhas do resumo. Agrupa os dias por horário e duração, na ordem da semana.
// Duração igual em todos: some das linhas e aparece uma vez, no fim da última
// ("Seg · Ter · Qui · 18:30 · 60 min"). Duração variando: cada linha leva a
// sua. Dias de treino sem horário: uma linha "… · sem horário definido"; sem
// nenhum horário, só "Sem horário definido".
export function resumoDaRotina(diasDeTreino: readonly DiaDaSemana[], rotina: RotinaDeTreino | undefined): string[] {
  if (diasDeTreino.length === 0) return []
  const comHorario = diasDeTreino
    .map((dia) => rotina?.treinos.find((t) => t.dia_da_semana === dia))
    .filter((t): t is TreinoNaRotina => t !== undefined)
  const semHorario = diasDeTreino.filter((dia) => !comHorario.some((t) => t.dia_da_semana === dia))
  if (comHorario.length === 0) return ["Sem horário definido"]

  const duracaoUnica = comHorario.every((t) => t.duracao_min === comHorario[0].duracao_min)
  const grupos = new Map<string, { dias: DiaDaSemana[]; horario: string; duracao: number }>()
  for (const t of comHorario) {
    const chave = duracaoUnica ? t.horario : `${t.horario}|${t.duracao_min}`
    const grupo = grupos.get(chave) ?? { dias: [], horario: t.horario, duracao: t.duracao_min }
    grupo.dias.push(t.dia_da_semana)
    grupos.set(chave, grupo)
  }
  const linhas = [...grupos.values()].map((g) => {
    const partes = [...g.dias.map((d) => DIA_ABREVIADO[d]), g.horario]
    if (!duracaoUnica) partes.push(`${g.duracao} min`)
    return partes.join(" · ")
  })
  if (duracaoUnica) linhas[linhas.length - 1] += ` · ${comHorario[0].duracao_min} min`
  if (semHorario.length > 0) linhas.push(`${semHorario.map((d) => DIA_ABREVIADO[d]).join(" · ")} · sem horário definido`)
  return linhas
}
