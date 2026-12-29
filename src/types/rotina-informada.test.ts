// Rotina informada no Usuário e no Plano (ADR-0032): campo opcional, cada valor
// conferido, e o inválido recusado antes de gravar.
import "fake-indexeddb/auto"
import { describe, it, expect } from "vitest"
import { openDb } from "@/persistencia/idb/db"
import { createIdbAdapter } from "@/persistencia/idb/adapter"
import { construirUsuarioEPlano } from "@/features/onboarding/onboarding-core"
import { parsePlano, parseUsuario, rotinaDesejadaSchema, rotinaInformadaSchema } from "@/types"
import type { RotinaDesejada, RotinaInformada, Usuario } from "@/types"

const DESEJADA: RotinaDesejada = {
  dias_treino: ["Segunda", "Quarta", "Sexta"],
  refeicoes_por_dia: 5,
  acordar: "07:00",
  dormir: "23:00",
  horarios: { "almoco": "13:00", "pre-treino": "17:30" },
  refeicoes_livres: [{ dia: "Sabado", refeicao: "jantar" }],
  restricoes: ["lactose", "gluten", "oleaginosas", "ovo", "carne"],
  suplementos: { whey: false, creatina: true },
  treino: { tempo_min: 45, experiencia: "iniciante", local: "casa-halteres" },
}
const COMPLETA: RotinaInformada = { ...DESEJADA, horario_treino: { Segunda: "18:30", Sexta: "00:15" } }
const MINIMA: RotinaInformada = { dias_treino: [], refeicoes_por_dia: 3, acordar: "05:00", dormir: "22:00" }

const { usuario, plano } = construirUsuarioEPlano(
  { nome: "Atleta", peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao" },
  { gerarId: () => "plano-1", agora: () => new Date("2026-07-01T12:00:00.000Z") },
)

const INVALIDAS: [string, Record<string, unknown>][] = [
  ["dia desconhecido", { dias_treino: ["Feriado"] }],
  ["dia repetido", { dias_treino: ["Segunda", "Segunda"] }],
  ["sem os dias", { dias_treino: undefined }],
  ["2 refeições", { refeicoes_por_dia: 2 }],
  ["acordar fora do formato", { acordar: "7:00" }],
  ["dormir impossível", { dormir: "24:00" }],
  ["horário de treino impossível", { horario_treino: { Segunda: "18:75" } }],
  ["horário de treino em dia desconhecido", { horario_treino: { Feriado: "18:00" } }],
  ["horário de refeição impossível", { horarios: { almoco: "meio-dia" } }],
  ["refeição desconhecida", { horarios: { brunch: "10:00" } }],
  ["duas Refeições Livres", { refeicoes_livres: [{ dia: "Sabado" }, { dia: "Domingo" }] }],
  ["Refeição Livre no café", { refeicoes_livres: [{ dia: "Sabado", refeicao: "cafe-da-manha" }] }],
  ["restrição desconhecida", { restricoes: ["soja"] }],
  ["suplemento como restrição", { restricoes: ["suplemento"] }],
  ["suplementos pela metade", { suplementos: { whey: true } }],
  ["tempo desconhecido", { treino: { ...COMPLETA.treino, tempo_min: 50 } }],
  ["experiência desconhecida", { treino: { ...COMPLETA.treino, experiencia: "elite" } }],
  ["local desconhecido", { treino: { ...COMPLETA.treino, local: "praia" } }],
]

describe("schema da Rotina informada", () => {
  it.each([["completa", COMPLETA], ["mínima", MINIMA]])("%s: volta idêntica", (_, rotina) => {
    expect(rotinaInformadaSchema.parse(rotina)).toEqual(rotina)
  })

  it.each(INVALIDAS)("%s: recusada", (_, troca) => {
    expect(rotinaInformadaSchema.safeParse({ ...COMPLETA, ...troca }).success).toBe(false)
  })

  it("a desejada não guarda o horário de treino: a fonte é a Rotina de treino", () => {
    expect(rotinaDesejadaSchema.parse(COMPLETA)).toEqual(DESEJADA)
  })

  it("no Usuário e no Plano é opcional: sem o campo, nada aparece", () => {
    expect(parseUsuario(usuario)).toEqual(usuario)
    expect(parsePlano(plano)).toEqual(plano)
    expect(parseUsuario(usuario)).not.toHaveProperty("rotina_informada")
    expect(parsePlano(plano)).not.toHaveProperty("rotina_informada")
  })

  it("com o campo, os dois voltam idênticos", () => {
    expect(parseUsuario({ ...usuario, rotina_informada: DESEJADA })).toEqual({ ...usuario, rotina_informada: DESEJADA })
    expect(parsePlano({ ...plano, rotina_informada: COMPLETA })).toEqual({ ...plano, rotina_informada: COMPLETA })
  })
})

describe("valor inválido não é gravado", () => {
  let contador = 0

  it.each(INVALIDAS)("%s: o banco fica como estava", async (_, troca) => {
    const adapter = createIdbAdapter(await openDb(`test-rotina-informada-${++contador}`))
    await adapter.planos.arquivarEAtivar(plano, plano.vigencia.inicio)
    await adapter.usuarios.salvar(usuario)
    const antes = await adapter.backup.lerTudo(usuario.id)

    const rotina_informada = { ...COMPLETA, ...troca } as RotinaInformada
    const novo = { ...plano, id: "plano-2" as typeof plano.id, rotina_informada }
    await expect(adapter.usuarios.salvar({ ...usuario, rotina_informada } as Usuario)).rejects.toThrow()
    await expect(adapter.planos.salvar(novo)).rejects.toThrow()
    await expect(adapter.planos.arquivarEAtivar(novo, plano.vigencia.inicio)).rejects.toThrow()

    expect(await adapter.backup.lerTudo(usuario.id)).toEqual(antes)
  })
})
