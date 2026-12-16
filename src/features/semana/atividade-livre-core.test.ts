import { describe, it, expect } from "vitest"
import {
  formDeAtividade, formNovo, lerDuracao, montarAtividade, ordenarAtividades, rotuloDaAtividade,
  validarHorario, type FormAtividade,
} from "./atividade-livre-core"
import { definirTreinoNaRotina, treinoNaRotina } from "./rotina-core"
import { parseAtividadeLivre, parseUsuario } from "@/types"
import type { AtividadeLivre, AtividadeLivreId, ISODate, UsuarioId } from "@/types"

const d = (s: string) => s as ISODate
const AGORA = new Date("2026-07-29T15:00:00.000Z")
const NOVA = { nova: { id: "at-1" as AtividadeLivreId, usuario_id: "usuario-local" as UsuarioId } }

const valido: FormAtividade = { tipo: "JiuJitsu", nome: "", data: "2026-08-02", horario: "10:00", duracao: "90" }

describe("formulário de atividade livre", () => {
  it("painel novo: sem tipo, o dia dado, hora em branco, 60 min", () => {
    expect(formNovo(d("2026-07-29"))).toEqual({ tipo: null, nome: "", data: "2026-07-29", horario: "", duracao: "60" })
  })

  it("monta uma atividade nova com criado_em e editado_em nulo", () => {
    const r = montarAtividade(valido, NOVA, AGORA)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.atividade).toEqual({
      id: "at-1",
      usuario_id: "usuario-local",
      data: "2026-08-02",
      atividade: { tipo: "JiuJitsu" },
      horario: "10:00",
      duracao_min: 90,
      criado_em: "2026-07-29T15:00:00.000Z",
      editado_em: null,
    })
    // O que sai daqui passa pela validação da persistência.
    expect(parseAtividadeLivre(r.atividade)).toEqual(r.atividade)
  })

  it("edição mantém id e criado_em e carimba editado_em", () => {
    const r = montarAtividade(valido, NOVA, AGORA)
    if (!r.ok) throw new Error("devia ser válido")
    const depois = new Date("2026-07-30T09:00:00.000Z")
    const e = montarAtividade({ ...valido, horario: "11:00" }, { existente: r.atividade }, depois)
    if (!e.ok) throw new Error("devia ser válido")
    expect(e.atividade.id).toBe("at-1")
    expect(e.atividade.criado_em).toBe("2026-07-29T15:00:00.000Z")
    expect(e.atividade.editado_em).toBe("2026-07-30T09:00:00.000Z")
    expect(e.atividade.horario).toBe("11:00")
  })

  it("Outra exige nome de 1 a 40 caracteres (aparado)", () => {
    const sem = montarAtividade({ ...valido, tipo: "Outra", nome: "   " }, NOVA, AGORA)
    expect(sem.ok ? null : sem.erros.nome).toBe("Dê um nome à atividade.")
    const longo = montarAtividade({ ...valido, tipo: "Outra", nome: "x".repeat(41) }, NOVA, AGORA)
    expect(longo.ok ? null : longo.erros.nome).toBe("No máximo 40 caracteres.")
    const ok = montarAtividade({ ...valido, tipo: "Outra", nome: "  Remo " }, NOVA, AGORA)
    expect(ok.ok && ok.atividade.atividade).toEqual({ tipo: "Outra", nome: "Remo" })
  })

  it("o nome só vale para Outra", () => {
    const r = montarAtividade({ ...valido, nome: "ignorado" }, NOVA, AGORA)
    expect(r.ok && r.atividade.atividade).toEqual({ tipo: "JiuJitsu" })
  })

  it("erros por campo: tipo, dia, hora e duração", () => {
    const r = montarAtividade({ tipo: null, nome: "", data: "2026-02-30", horario: "25:00", duracao: "0" }, NOVA, AGORA)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(Object.keys(r.erros).sort()).toEqual(["data", "duracao", "horario", "tipo"])
  })

  it("hora e duração", () => {
    expect(validarHorario("")).toBe("Informe a hora.")
    expect(validarHorario("7:00")).toBe("Use o formato HH:MM.")
    expect(validarHorario("23:59")).toBeNull()
    expect(lerDuracao("")).toEqual({ erro: "Informe a duração." })
    expect(lerDuracao("1,5")).toEqual({ erro: "Use minutos inteiros." })
    expect(lerDuracao("601")).toEqual({ erro: "Entre 1 e 600 minutos." })
    expect(lerDuracao(" 45 ")).toEqual({ minutos: 45 })
  })

  it("rótulos, ida e volta do formulário e ordenação", () => {
    const r = montarAtividade({ ...valido, tipo: "Natacao" }, NOVA, AGORA)
    if (!r.ok) throw new Error("devia ser válido")
    expect(rotuloDaAtividade(r.atividade.atividade)).toBe("Natação")
    expect(rotuloDaAtividade({ tipo: "Outra", nome: "Remo" })).toBe("Remo")
    expect(formDeAtividade(r.atividade)).toEqual({ ...valido, tipo: "Natacao" })

    const a = (id: string, data: string, horario: string) => ({ ...r.atividade, id: id as AtividadeLivreId, data: d(data), horario }) as AtividadeLivre
    expect(ordenarAtividades([a("3", "2026-08-02", "07:00"), a("2", "2026-08-01", "19:00"), a("1", "2026-08-01", "07:00")]).map((x) => x.id)).toEqual(["1", "2", "3"])
  })
})

describe("Rotina de treino", () => {
  it("define e substitui por dia, em ordem de domingo a sábado", () => {
    let rotina = definirTreinoNaRotina(undefined, { dia_da_semana: "Sexta", horario: "18:30", duracao_min: 60 })
    rotina = definirTreinoNaRotina(rotina, { dia_da_semana: "Segunda", horario: "07:00", duracao_min: 55 })
    rotina = definirTreinoNaRotina(rotina, { dia_da_semana: "Sexta", horario: "19:00", duracao_min: 50 })
    expect(rotina.treinos.map((t) => [t.dia_da_semana, t.horario])).toEqual([["Segunda", "07:00"], ["Sexta", "19:00"]])
    expect(treinoNaRotina(rotina, "Sexta")?.duracao_min).toBe(50)
    expect(treinoNaRotina(rotina, "Terca")).toBeNull()
    expect(treinoNaRotina(undefined, "Terca")).toBeNull()
  })

  it("Usuário sem rotina_treino continua válido; com rotina, é validada", () => {
    const usuario = {
      id: "usuario-local",
      nome: "Atleta",
      email: "atleta@exemplo.com",
      peso_kg: 80,
      altura_cm: 180,
      idade: 30,
      sexo: "M",
      fator_atividade: "ModeramenteAtivo",
      objetivo: "Manutencao",
      plano_ativo_id: null,
      criado_em: "2026-07-01T10:00:00.000Z",
    }
    expect(parseUsuario(usuario).rotina_treino).toBeUndefined()
    const rotina = { treinos: [{ dia_da_semana: "Segunda", horario: "18:30", duracao_min: 55 }] }
    expect(parseUsuario({ ...usuario, rotina_treino: rotina }).rotina_treino).toEqual(rotina)
    const repetida = { treinos: [rotina.treinos[0], rotina.treinos[0]] }
    expect(() => parseUsuario({ ...usuario, rotina_treino: repetida })).toThrow()
    expect(() => parseUsuario({ ...usuario, rotina_treino: { treinos: [{ ...rotina.treinos[0], horario: "18h" }] } })).toThrow()
  })
})
