import { describe, it, expect } from "vitest"
import { atividadesDoDia, ROTULO_JJ_ANTERIOR } from "./atividades-do-dia-core"
import type {
  AtividadeLivre, AtividadeLivreId, ISODate, ISOTimestamp, PlanoId, RegistroDeAderencia, RegistroId,
  TipoAtividadeLivre, UsuarioId,
} from "@/types"

const DIA = "2026-07-27" as ISODate
const uid = "usuario-local" as UsuarioId

function livre(id: string, horario: string, atividade: TipoAtividadeLivre, data: ISODate = DIA): AtividadeLivre {
  return {
    id: id as AtividadeLivreId,
    usuario_id: uid,
    data,
    atividade,
    horario,
    duracao_min: 60,
    criado_em: "2026-07-27T10:00:00.000Z" as ISOTimestamp,
    editado_em: null,
  }
}

function registro(jj_realizado: boolean | null, data: ISODate = DIA): RegistroDeAderencia {
  return {
    id: "reg-1" as RegistroId,
    usuario_id: uid,
    plano_id: "plano-1" as PlanoId,
    data,
    editado_em: null,
    registros_refeicao: [],
    agua_consumida_ml: null,
    treino_realizado: null,
    jj_realizado,
    checklist: {},
    registros_exercicio: [],
  }
}

const corrida = livre("a", "07:00", { tipo: "Corrida" })
const futebol = livre("b", "19:00", { tipo: "Futebol" })
const jj = livre("c", "17:00", { tipo: "JiuJitsu" })

describe("atividadesDoDia", () => {
  it("sem Registro: só as atividades livres do dia, por horário", () => {
    expect(atividadesDoDia(DIA, [futebol, corrida], null)).toEqual([
      { tipo: "livre", atividade: corrida },
      { tipo: "livre", atividade: futebol },
    ])
  })

  it("ignora atividades de outros dias", () => {
    const outroDia = livre("x", "08:00", { tipo: "Natacao" }, "2026-07-28" as ISODate)
    expect(atividadesDoDia(DIA, [outroDia, corrida], null)).toEqual([{ tipo: "livre", atividade: corrida }])
  })

  it("Registro antigo com jj_realizado true: item virtual no fim da lista", () => {
    expect(atividadesDoDia(DIA, [futebol, corrida], registro(true))).toEqual([
      { tipo: "livre", atividade: corrida },
      { tipo: "livre", atividade: futebol },
      { tipo: "jj-anterior", data: DIA },
    ])
    expect(atividadesDoDia(DIA, [], registro(true))).toEqual([{ tipo: "jj-anterior", data: DIA }])
  })

  it("jj_realizado false ou null não gera item (não feito e sem registro não são atividade)", () => {
    expect(atividadesDoDia(DIA, [corrida], registro(false))).toEqual([{ tipo: "livre", atividade: corrida }])
    expect(atividadesDoDia(DIA, [corrida], registro(null))).toEqual([{ tipo: "livre", atividade: corrida }])
  })

  it("deduplica: com uma atividade livre de Jiu-jítsu no dia, o item virtual não aparece", () => {
    expect(atividadesDoDia(DIA, [corrida, jj], registro(true))).toEqual([
      { tipo: "livre", atividade: corrida },
      { tipo: "livre", atividade: jj },
    ])
  })

  it("Registro de outra data não conta", () => {
    expect(atividadesDoDia(DIA, [], registro(true, "2026-07-26" as ISODate))).toEqual([])
  })

  it("rótulo do item virtual", () => {
    expect(ROTULO_JJ_ANTERIOR).toBe("Jiu-jítsu · registro anterior")
  })
})
