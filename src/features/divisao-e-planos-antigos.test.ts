// A divisão de treino (ADR-0030) e os Planos antigos convivem: os dois passam pelo
// backup sem mudar e aparecem em Hoje, Semana e Progresso. O arquivo antigo é o
// fictício do e2e (usuário "Atleta"), de antes da divisão.

import { describe, it, expect } from "vitest"
import textoAtleta from "../../e2e/fixtures/backup-atleta.json?raw"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import { gerarPlano } from "@/motor-geracao"
import type { DiaDaSemana, ISODate, Plano, PlanoAtivo, RegistroDeAderencia } from "@/types"
import { lerBackup, montarArquivo, serializarArquivo } from "./backup/backup-core"
import { resumirTreino } from "./hoje/painel-core"
import { planejarSemana } from "./semana/semana-core"
import { resumirTreinos } from "./progresso/progresso-core"

const EXERCICIOS = new Map(BANCO_EXERCICIOS.map((e) => [e.id as string, e]))
const HOJE = "2026-07-29" as ISODate // quarta
const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]

function ler(texto: string) {
  const r = lerBackup(texto)
  if (!r.ok) throw new Error(JSON.stringify(r.erro))
  return r.backup.conteudo
}

// Hoje: o nome e quantos exercícios aparecem em cada sessão.
const emHoje = (plano: Plano) => plano.sessoes_treino.map((s) => {
  const { nome, exercicios } = resumirTreino(s, EXERCICIOS)
  expect(exercicios).toHaveLength(s.slots.length) // nenhum some da lista
  return `${s.dia_da_semana}: ${nome} (${exercicios.length})`
})

const naSemana = (planos: readonly Plano[], registros: readonly RegistroDeAderencia[]) =>
  planejarSemana({ hoje: HOJE, planos, registros, atividades: [], exercicios: EXERCICIOS, rotina: undefined })
    .map((d) => d.treino?.nome ?? null)

const SETE_DIAS = { de: "2026-07-23" as ISODate, ate: HOJE, dias: 7 }

describe("backup de antes da divisão", () => {
  const conteudo = ler(textoAtleta)

  it("importa sem mudar nada, com os ids de sessão antigos", () => {
    expect(conteudo).toEqual(JSON.parse(textoAtleta).dados)
    for (const p of conteudo.planos) {
      expect(p.sessoes_treino.map((s) => s.id)).toEqual([
        "sessao-segunda", "sessao-terca", "sessao-quarta", "sessao-quinta", "sessao-sabado",
      ])
    }
  })

  it("aparece igual em Hoje, Semana e Progresso", () => {
    const hoje = [
      "Segunda: Peito e tríceps (5)",
      "Terca: Costas e bíceps (6)",
      "Quarta: Peito (4)",
      "Quinta: Ombros (6)",
      "Sabado: Quadríceps, isquiotibiais, panturrilha, abdômen e costas (11)",
    ]
    for (const p of conteudo.planos) expect(emHoje(p)).toEqual(hoje)
    expect(naSemana(conteudo.planos, conteudo.registros).filter(Boolean)).toHaveLength(5)
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, planos: conteudo.planos, registros: conteudo.registros }).planejados).toBe(5)
  })
})

describe("Plano com a divisão, junto dos antigos", () => {
  const antigo = ler(textoAtleta)
  const ativo = antigo.planos.find((p) => p.vigencia.status === "ativo") as PlanoAtivo
  const comDivisao = (dias_treino: readonly DiaDaSemana[]): Plano => ({
    ...ativo,
    ...gerarPlano({
      peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
      rotina: { dias_treino, refeicoes_por_dia: 5, acordar: "07:00", dormir: "23:00" },
    }),
  })
  const arquivado = antigo.planos.filter((p) => p !== ativo)

  it("com sete sessões, exporta e importa sem mudar nada", () => {
    const planos = [...arquivado, comDivisao(SEMANA)]
    const { arquivo, problema } = montarArquivo(
      { ...antigo, planos }, { versaoApp: "1.0.0", exportadoEm: new Date("2026-07-29T15:00:00Z"), dbVersion: 3 },
    )
    expect(problema).toBeNull()
    expect(ler(serializarArquivo(arquivo)).planos).toEqual(planos)
  })

  it("o Plano sem rotina, o do app hoje, não tem sessão vazia: a contagem segue em 5", () => {
    const { sessoes_treino } = gerarPlano({
      peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
    })
    expect(sessoes_treino.every((s) => s.slots.length > 0)).toBe(true)
    const planos = [...arquivado, { ...ativo, sessoes_treino }]
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, planos, registros: [] }).planejados).toBe(5)
  })

  it("casa sem equipamento, quarta e quinta: a quarta vazia aparece na Semana e não conta", () => {
    const { sessoes_treino } = gerarPlano({
      peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
      rotina: {
        dias_treino: ["Quarta", "Quinta"], refeicoes_por_dia: 5, acordar: "07:00", dormir: "23:00",
        treino: { tempo_min: 60, experiencia: "iniciante", local: "casa-sem-equipamento" },
      },
    })
    const planos = [...arquivado, { ...ativo, sessoes_treino }]
    expect(naSemana(planos, []).filter((nome) => nome !== null)).toHaveLength(2)
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, planos, registros: [] })).toEqual({ planejados: 1, feitos: 0 })
  })

  it("todo dia pedido aparece em Hoje e na Semana, e o Progresso conta os sete", () => {
    const planos = [...arquivado, comDivisao(SEMANA)]
    expect(emHoje(planos[1])).toHaveLength(7)
    expect(emHoje(planos[1])[1]).toBe("Terca: Abdômen (4)")
    expect(naSemana(planos, []).every(Boolean)).toBe(true)
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, planos, registros: [] }).planejados).toBe(7)
  })
})
