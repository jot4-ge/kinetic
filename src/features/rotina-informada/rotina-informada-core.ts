// Rotina informada no Perfil (ADR-0032) — núcleo puro: nomes, resumo e o
// formulário de edição.

import type { DiaDaSemana, LocalDeTreino, NivelDeExperiencia, RotinaDesejada, Usuario } from "@/types"
import type { UsuarioRepositorio } from "@/persistencia/contratos"
import { DIA_ABREVIADO, DIA_NOME, ORDEM_DIAS } from "@/features/perfil/perfil-core"
import { validarHorario } from "@/features/semana/atividade-livre-core"
import { temVigiliaMinima } from "@/dominio/rotina-informada"
import { treinoDaRotina } from "@/banco-opcoes"

export type Restricao = NonNullable<RotinaDesejada["restricoes"]>[number]
export type Suplemento = "whey" | "creatina"

export const NIVEL_LABEL: Record<NivelDeExperiencia, string> = {
  iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado",
}

export const LOCAL_LABEL: Record<LocalDeTreino, string> = {
  "academia": "Academia", "casa-halteres": "Casa com halteres", "casa-sem-equipamento": "Casa sem equipamento",
}

export const RESTRICAO_LABEL: Record<Restricao, string> = {
  lactose: "Lactose", gluten: "Glúten", oleaginosas: "Oleaginosas e amendoim", ovo: "Ovo", carne: "Carne",
}

export const SUPLEMENTO_LABEL: Record<Suplemento, string> = { whey: "Whey", creatina: "Creatina" }

/** "a", "a e b", "a, b e c". */
export function listar(itens: readonly string[]): string {
  return itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`
}

const naSemana = (dias: readonly DiaDaSemana[]) => ORDEM_DIAS.filter((d) => dias.includes(d))
const minuscula = (s: string) => s.charAt(0).toLocaleLowerCase("pt-BR") + s.slice(1)

const suplementosDe = (r: RotinaDesejada): Suplemento[] =>
  (["whey", "creatina"] as const).filter((s) => r.suplementos?.[s] !== false)

// ─── Resumo ──────────────────────────────────────────────────────────────────

export interface LinhaDoResumo {
  readonly rotulo: string
  readonly valor: string
}

export function resumirRotina(rotina: RotinaDesejada): readonly LinhaDoResumo[] {
  const { tempo_min, experiencia, local } = treinoDaRotina(rotina)
  const dias = naSemana(rotina.dias_treino).map((d) => DIA_ABREVIADO[d])
  const livre = rotina.refeicoes_livres?.[0]
  const restricoes = (Object.keys(RESTRICAO_LABEL) as Restricao[]).filter((r) => rotina.restricoes?.includes(r))
  const suplementos = suplementosDe(rotina)
  return [
    { rotulo: "Treino", valor: dias.length > 0 ? dias.join(" · ") : "Nenhum dia" },
    { rotulo: "Tempo", valor: `${tempo_min} min` },
    { rotulo: "Experiência", valor: NIVEL_LABEL[experiencia] },
    { rotulo: "Local", valor: LOCAL_LABEL[local] },
    { rotulo: "Refeições", valor: `${rotina.refeicoes_por_dia} por dia` },
    {
      rotulo: "Refeição Livre",
      valor: livre ? `${DIA_NOME[livre.dia]}, no ${livre.refeicao === "jantar" ? "jantar" : "almoço"}` : "Nenhuma",
    },
    { rotulo: "Acordar e dormir", valor: `${rotina.acordar} às ${rotina.dormir}` },
    {
      rotulo: "Evitar",
      valor: restricoes.length > 0 ? listar(restricoes.map((r, i) => (i === 0 ? RESTRICAO_LABEL[r] : minuscula(RESTRICAO_LABEL[r])))) : "Nada",
    },
    {
      rotulo: "Suplementos",
      valor: suplementos.length > 0 ? listar(suplementos.map((s, i) => (i === 0 ? SUPLEMENTO_LABEL[s] : minuscula(SUPLEMENTO_LABEL[s])))) : "Nenhum",
    },
  ]
}

// ─── Formulário ──────────────────────────────────────────────────────────────

export interface FormRotina {
  dias: readonly DiaDaSemana[]
  tempo: string
  experiencia: NivelDeExperiencia
  local: LocalDeTreino
  refeicoes: string
  diaLivre: DiaDaSemana | "nenhum"
  refeicaoLivre: "almoco" | "jantar"
  restricoes: readonly Restricao[]
  suplementos: readonly Suplemento[]
  acordar: string
  dormir: string
}

export type ErrosRotina = Partial<Record<"acordar" | "dormir", string>>

export function formDaRotina(rotina: RotinaDesejada): FormRotina {
  const { tempo_min, experiencia, local } = treinoDaRotina(rotina)
  const livre = rotina.refeicoes_livres?.[0]
  return {
    dias: naSemana(rotina.dias_treino),
    tempo: String(tempo_min),
    experiencia,
    local,
    refeicoes: String(rotina.refeicoes_por_dia),
    diaLivre: livre?.dia ?? "nenhum",
    refeicaoLivre: livre?.refeicao ?? "almoco",
    restricoes: rotina.restricoes ?? [],
    suplementos: suplementosDe(rotina),
    acordar: rotina.acordar,
    dormir: rotina.dormir,
  }
}

// `atual` guarda o que o formulário não edita (os horários das refeições).
export function rotinaDoForm(
  form: FormRotina, atual: RotinaDesejada,
): { ok: true; rotina: RotinaDesejada } | { ok: false; erros: ErrosRotina } {
  const erros: ErrosRotina = {}
  const acordar = validarHorario(form.acordar)
  const dormir = validarHorario(form.dormir)
  if (acordar) erros.acordar = acordar
  if (dormir) erros.dormir = dormir
  if (!acordar && !dormir && !temVigiliaMinima(form)) erros.dormir = "Deixe ao menos 12 horas entre acordar e dormir."
  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    rotina: {
      ...atual,
      dias_treino: form.dias,
      refeicoes_por_dia: Number(form.refeicoes) as RotinaDesejada["refeicoes_por_dia"],
      acordar: form.acordar,
      dormir: form.dormir,
      refeicoes_livres: form.diaLivre === "nenhum" ? [] : [{ dia: form.diaLivre, refeicao: form.refeicaoLivre }],
      restricoes: form.restricoes,
      suplementos: { whey: form.suplementos.includes("whey"), creatina: form.suplementos.includes("creatina") },
      treino: {
        tempo_min: Number(form.tempo) as NonNullable<RotinaDesejada["treino"]>["tempo_min"],
        experiencia: form.experiencia,
        local: form.local,
      },
    },
  }
}

/** Grava a rotina desejada; o Plano não muda. Devolve o Usuario gravado. */
export async function gravarRotinaDesejada(
  usuarios: Pick<UsuarioRepositorio, "salvar">, usuario: Usuario, rotina: RotinaDesejada,
): Promise<Usuario> {
  const atualizado: Usuario = { ...usuario, rotina_informada: rotina }
  await usuarios.salvar(atualizado)
  return atualizado
}
