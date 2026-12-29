import { describe, it, expect } from "vitest"
import { criarMolde } from "@/banco-opcoes"
import {
  PASSOS, RASCUNHO_INICIAL, agendaDoRascunho, avisaAvancado, avisaCutting, horariosPropostos, marcarDias,
  marcarSemTreino, marcarVariaPorDia, passoAnterior, passoSeguinte, posicaoDoPasso, primeiroPendente, resolverPasso,
  rotinaDoRascunho, type IdPasso, type Rascunho,
} from "./fluxo-core"

// Atleta fictício.
const FORM = {
  nome: "Atleta", peso_kg: "76,5", altura_cm: "178", idade: "28", sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Cutting",
}
const COMPLETO: Rascunho = {
  ...RASCUNHO_INICIAL, form: FORM, dias: ["Segunda", "Quarta"], experiencia: "intermediario", horarioTreino: "18:30",
}
const validar = (id: IdPasso, r: Rascunho) => PASSOS.find((p) => p.id === id)!.validar(r)
const comForm = (parte: Partial<typeof FORM>): Rascunho => ({ ...COMPLETO, form: { ...FORM, ...parte } })

describe("validação por passo: cada um só valida o que mostra", () => {
  it("o rascunho inicial só tem erro nos campos sem padrão", () => {
    expect(Object.fromEntries(PASSOS.map((p) => [p.id, Object.keys(p.validar(RASCUNHO_INICIAL)).sort()]))).toEqual({
      voce: ["altura_cm", "idade", "nome", "peso_kg", "sexo"], objetivo: ["fator_atividade", "objetivo"],
      dias: ["dias"], treino: ["experiencia"], horarios: [], revisao: [],
    })
    for (const p of PASSOS) expect(p.validar(COMPLETO)).toEqual({})
  })

  it("abaixo de 14 anos diz o motivo; 14 passa; fora da faixa por cima usa a mensagem comum", () => {
    for (const idade of ["13", "0", " 9 "]) {
      expect(validar("voce", comForm({ idade }))).toEqual({ idade: "O Kinetic gera planos a partir de 14 anos." })
    }
    expect(validar("voce", comForm({ idade: "14" }))).toEqual({})
    expect(validar("voce", comForm({ idade: "101" })).idade).toBe("Valor fora da faixa (14–100).")
  })

  it("zero dias só passa com o gesto, e marcar um dia o desfaz", () => {
    const vazio = marcarDias(COMPLETO, [])
    expect(validar("dias", vazio)).toHaveProperty("dias")
    const sem = marcarSemTreino(COMPLETO, true)
    expect(sem.dias).toEqual([])
    expect(validar("dias", sem)).toEqual({})
    expect(marcarDias(sem, ["Sexta"]).semTreino).toBe(false)
  })

  it("horários: formato, 12 horas acordado e treino dentro do período", () => {
    expect(validar("horarios", { ...COMPLETO, acordar: "" })).toEqual({ acordar: "Informe a hora." })
    expect(validar("horarios", { ...COMPLETO, dormir: "18:59" })).toEqual({ dormir: "Deixe ao menos 12 horas entre acordar e dormir." })
    expect(validar("horarios", { ...COMPLETO, horarioTreino: "" })).toEqual({})
    expect(validar("horarios", { ...COMPLETO, horarioTreino: "03:00" }).horarioTreino)
      .toBe("Fora do período entre acordar (07:00) e dormir (23:00). Ajuste este horário ou um dos dois.")
  })

  it("com horário por dia, o erro fica no dia certo", () => {
    const r = { ...marcarVariaPorDia(COMPLETO, true), horariosPorDia: { Segunda: "18:30", Quarta: "05:00", Sexta: "03:00" } }
    expect(Object.keys(validar("horarios", r))).toEqual(["treino-Quarta"])
  })

  // O passo não pode deixar passar o que o Motor recusa, nem recusar o que ele aceita.
  it("aceita exatamente as rotinas que o Motor aceita", () => {
    const h = (n: number) => `${String(n % 24).padStart(2, "0")}:00`
    for (let acordar = 0; acordar < 24; acordar += 3) for (let vigilia = 10; vigilia < 24; vigilia += 2) for (let treino = 0; treino < 24; treino += 2) {
      const r = { ...COMPLETO, acordar: h(acordar), dormir: h(acordar + vigilia), horarioTreino: h(treino) }
      const gerar = () => criarMolde({ ...rotinaDoRascunho(r), horario_treino: { Segunda: r.horarioTreino, Quarta: r.horarioTreino } })
      if (Object.keys(validar("horarios", r)).length === 0) expect(gerar, JSON.stringify(r)).not.toThrow()
      else expect(gerar, JSON.stringify(r)).toThrow()
    }
  })
})

describe("menores de 18 anos: o aviso na hora", () => {
  it("só de 14 a 17, em Cutting e no avançado", () => {
    for (const [idade, avisa] of [["", false], ["13", false], ["14", true], ["17", true], ["18", false]] as const) {
      expect(avisaCutting(comForm({ idade }))).toBe(avisa)
      expect(avisaAvancado({ ...comForm({ idade }), experiencia: "avancado" })).toBe(avisa)
    }
    expect(avisaCutting(comForm({ idade: "16", objetivo: "Bulk" }))).toBe(false)
    expect(avisaAvancado(comForm({ idade: "16" }))).toBe(false)
  })
})

describe("navegação entre passos", () => {
  const caminho = (r: Rascunho) => {
    const ids: IdPasso[] = [PASSOS[0].id]
    for (let p = passoSeguinte(r, ids[0]); p; p = passoSeguinte(r, p.id)) ids.push(p.id)
    return ids
  }

  it("segue a lista, e zero dias pula 'Como você treina' na ida e na volta", () => {
    expect(caminho(COMPLETO)).toEqual(PASSOS.map((p) => p.id))
    const sem = marcarSemTreino(COMPLETO, true)
    expect(caminho(sem)).toEqual(["voce", "objetivo", "dias", "horarios", "revisao"])
    expect(passoAnterior(sem, "horarios")?.id).toBe("dias")
    expect(passoAnterior(COMPLETO, "voce")).toBeNull()
  })

  it("o total não muda com o passo pulado", () => {
    expect(posicaoDoPasso("horarios")).toEqual({ numero: 5, total: 6 })
  })

  it("um endereço adiantado volta ao primeiro passo que falta", () => {
    expect(resolverPasso(RASCUNHO_INICIAL, "revisao").id).toBe("voce")
    expect(resolverPasso(RASCUNHO_INICIAL, null).id).toBe("voce")
    expect(resolverPasso(COMPLETO, "nao-existe").id).toBe("voce")
    expect(resolverPasso({ ...COMPLETO, experiencia: null }, "revisao").id).toBe("treino")
    expect(resolverPasso(COMPLETO, "revisao").id).toBe("revisao")
    expect(resolverPasso(marcarSemTreino(COMPLETO, true), "treino").id).toBe("horarios")
  })

  it("sair de zero dias abre a pergunta que faltava", () => {
    const sem = marcarSemTreino({ ...COMPLETO, experiencia: null }, true)
    expect(primeiroPendente(sem, "revisao")).toBeNull()
    expect(primeiroPendente(marcarDias(sem, ["Terca"]), "revisao")?.id).toBe("treino")
  })
})

describe("Rotina de treino do rascunho", () => {
  const antiga = { treinos: [
    { dia_da_semana: "Segunda" as const, horario: "06:00", duracao_min: 90 }, { dia_da_semana: "Sexta" as const, horario: "20:00", duracao_min: 40 },
  ] }

  it("a duração nova é o tempo por treino; a já gravada fica, e o dia fora da rotina também", () => {
    expect(agendaDoRascunho(COMPLETO)).toEqual({ treinos: [
      { dia_da_semana: "Segunda", horario: "18:30", duracao_min: 60 }, { dia_da_semana: "Quarta", horario: "18:30", duracao_min: 60 },
    ] })
    expect(agendaDoRascunho(COMPLETO, antiga)?.treinos).toEqual([
      { dia_da_semana: "Segunda", horario: "18:30", duracao_min: 90 }, { dia_da_semana: "Quarta", horario: "18:30", duracao_min: 60 },
      antiga.treinos[1],
    ])
  })

  it("sem horário não há entrada; sem nenhuma, o campo não existe", () => {
    expect(agendaDoRascunho({ ...COMPLETO, horarioTreino: "" })).toBeUndefined()
    expect(agendaDoRascunho({ ...COMPLETO, horarioTreino: "" }, antiga)?.treinos).toEqual([antiga.treinos[1]])
  })

  it("'Varia por dia' parte do horário já digitado e guarda os que a pessoa mudou", () => {
    const r = marcarVariaPorDia(COMPLETO, true)
    expect(r.horariosPorDia).toEqual({ Segunda: "18:30", Quarta: "18:30" })
    const mudado = { ...r, horariosPorDia: { ...r.horariosPorDia, Quarta: "07:00" } }
    expect(marcarVariaPorDia(marcarVariaPorDia(mudado, false), true).horariosPorDia).toEqual(mudado.horariosPorDia)
  })
})

describe("horários propostos das refeições", () => {
  it("são os do Molde que o Motor usa, e somem com horário inválido", () => {
    expect(horariosPropostos({ ...COMPLETO, dias: [], semTreino: true })).toEqual([{
      dias: "Todos os dias",
      refeicoes: [
        { nome: "Café da manhã", horario: "07:30" }, { nome: "Almoço", horario: "12:30" },
        { nome: "Lanche", horario: "16:30" }, { nome: "Jantar", horario: "20:30" },
      ],
    }])
    expect(horariosPropostos(COMPLETO)!.map((d) => d.dias)).toEqual(["Seg · Qua", "Dom · Ter · Qui · Sex · Sáb"])
    expect(horariosPropostos({ ...COMPLETO, dormir: "12:00" })).toBeNull()
  })
})
