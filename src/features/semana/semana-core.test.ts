import { describe, it, expect } from "vitest"
import {
  detalheDoTreino, formatarDiaCurto, formatarIntervalo, itensDoDia, kcalPrevistas, numeroDaSemana,
  planejarDia, planejarSemana, planoDoDia, proximosDias, resumirSemanaPlanejada, semanaCumprida,
  tituloDoTreino, type ContextoSemana,
} from "./semana-core"
import type {
  AtividadeLivre, AtividadeLivreId, DiaDaSemana, Exercicio, ExercicioId, ISODate, ISOTimestamp, Plano,
  PlanoId, Refeicao, RegistroDeAderencia, RegistroDeRefeicao, RegistroId, SessaoTreino, UsuarioId,
} from "@/types"

const d = (s: string) => s as ISODate

// 2026-07-29 é uma QUARTA-feira; a semana dela vai de 26 (domingo) a 1º/ago.
const HOJE = d("2026-07-29")
const TODOS: readonly DiaDaSemana[] = ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"]

function refeicao(id: string, horario: string, kcal = 400): Refeicao {
  return {
    id,
    nome: id,
    horario,
    opcoes: [{ id: `${id}-op`, descricao: "opção", macros: { kcal, proteina_g: 30, carboidrato_g: 40, gordura_g: 10 } }],
  }
}

const REFEICOES = [refeicao("cafe", "07:00", 500), refeicao("almoco", "12:30", 700), refeicao("jantar", "20:00", 600)]

const EXERCICIOS = new Map<string, Exercicio>([
  ["supino", { id: "supino" as ExercicioId, nome: "Supino", grupos_musculares: ["Peito"], series: 4, repeticao: { tipo: "Faixa", min: 8, max: 10 } }],
  ["triceps", { id: "triceps" as ExercicioId, nome: "Tríceps", grupos_musculares: ["Triceps"], series: 3, repeticao: { tipo: "Fixo", valor: 12 } }],
])

function sessao(dia: DiaDaSemana): SessaoTreino {
  return {
    id: `sessao-${dia.toLowerCase()}`,
    dia_da_semana: dia,
    slots: [
      { id: "slot-1", ordem: 1, opcoes: [{ id: "supino", exercicio_id: "supino" as ExercicioId }] },
      { id: "slot-2", ordem: 2, opcoes: [{ id: "triceps", exercicio_id: "triceps" as ExercicioId }] },
    ],
    tem_jj: false,
  }
}

// Segunda, Terça e Sexta com treino; o resto, descanso.
function plano(id = "plano-1", inicio = "2026-07-01", dias: DiaDaSemana[] = ["Segunda", "Terca", "Sexta"]): Plano {
  return {
    id: id as PlanoId,
    usuario_id: "usuario-local" as UsuarioId,
    autor_id: "usuario-local" as UsuarioId,
    vigencia: { status: "ativo", inicio: d(inicio) },
    objetivo: "Manutencao",
    meta_calorica_diaria: 2000,
    meta_proteina_diaria_g: 150,
    meta_carboidrato_diaria_g: 200,
    meta_gordura_diaria_g: 60,
    meta_agua_diaria_ml: 2800,
    perfis_refeicao: [{ dias: TODOS, refeicoes: REFEICOES }],
    sessoes_treino: dias.map(sessao),
    checklist_template: [],
    criado_em: `${inicio}T10:00:00.000Z` as ISOTimestamp,
  }
}

function registro(data: string, entradas: RegistroDeRefeicao[] = [], extra: Partial<RegistroDeAderencia> = {}): RegistroDeAderencia {
  return {
    id: `reg-${data}` as RegistroId,
    usuario_id: "usuario-local" as UsuarioId,
    plano_id: "plano-1" as PlanoId,
    data: d(data),
    editado_em: null,
    registros_refeicao: entradas,
    agua_consumida_ml: null,
    treino_realizado: null,
    jj_realizado: null,
    checklist: {},
    registros_exercicio: [],
    ...extra,
  }
}

const seguiu = (id: string): RegistroDeRefeicao => ({ refeicao_id: id, status: "Seguiu", opcao_seguida_id: `${id}-op` })
const completo = (data: string, extra: Partial<RegistroDeAderencia> = {}) =>
  registro(data, REFEICOES.map((r) => seguiu(r.id)), extra)

function atividade(id: string, data: string, horario: string, duracao_min = 60): AtividadeLivre {
  return {
    id: id as AtividadeLivreId,
    usuario_id: "usuario-local" as UsuarioId,
    data: d(data),
    atividade: { tipo: "JiuJitsu" },
    horario,
    duracao_min,
    criado_em: "2026-07-20T10:00:00.000Z" as ISOTimestamp,
    editado_em: null,
  }
}

function ctx(extra: Partial<ContextoSemana> = {}): ContextoSemana {
  return {
    hoje: HOJE,
    planos: [plano()],
    registros: [],
    atividades: [],
    exercicios: EXERCICIOS,
    rotina: undefined,
    ...extra,
  }
}

describe("datas da semana", () => {
  it("intervalo no mesmo mês, atravessando o mês e o ano", () => {
    expect(formatarIntervalo(d("2026-12-06"), d("2026-12-12"))).toBe("6 – 12 dez")
    expect(formatarIntervalo(d("2026-07-26"), d("2026-08-01"))).toBe("26 jul – 1 ago")
    expect(formatarIntervalo(d("2026-12-27"), d("2027-01-02"))).toBe("27 dez 2026 – 2 jan 2027")
  })

  it("dia curto", () => {
    expect(formatarDiaCurto(HOJE)).toBe("Qua · 29 jul")
  })

  it("Semana N conta desde a semana do início do Plano", () => {
    const p = plano("p", "2026-07-15") // quarta; a semana dele começa no domingo 12
    expect(numeroDaSemana(p, d("2026-07-15"))).toBe(1)
    expect(numeroDaSemana(p, d("2026-07-18"))).toBe(1) // sábado da mesma semana
    expect(numeroDaSemana(p, d("2026-07-19"))).toBe(2) // domingo seguinte
    expect(numeroDaSemana(p, HOJE)).toBe(3)
  })

  it("Semana N atravessa o horário de verão sem errar (dias em UTC)", () => {
    const p = plano("p", "2026-10-04")
    expect(numeroDaSemana(p, d("2026-11-08"))).toBe(6)
  })
})

describe("planejarDia", () => {
  it("dia de treino: nome, séries e, sem Rotina, sem horário nem duração", () => {
    const dia = planejarDia(d("2026-07-27"), ctx()) // segunda
    expect(dia.treino).toEqual({ nome: "Peito e tríceps", totalSeries: 7, horario: null, duracao_min: null })
    expect(dia.momento).toBe("passado")
  })

  it("a Rotina dá horário e duração ao dia da semana", () => {
    const rotina = { treinos: [{ dia_da_semana: "Segunda" as const, horario: "18:30", duracao_min: 55 }] }
    const dia = planejarDia(d("2026-07-27"), ctx({ rotina }))
    expect(dia.treino?.horario).toBe("18:30")
    expect(dia.treino?.duracao_min).toBe(55)
  })

  it("entrada da Rotina em dia sem sessão é ignorada", () => {
    const rotina = { treinos: [{ dia_da_semana: "Quarta" as const, horario: "07:00", duracao_min: 30 }] }
    expect(planejarDia(HOJE, ctx({ rotina })).treino).toBeNull()
  })

  it("descanso: Plano sem sessão no dia", () => {
    const dia = planejarDia(HOJE, ctx())
    expect(dia.treino).toBeNull()
    expect(dia.momento).toBe("hoje")
  })

  it("kcal previstas = soma das refeições do Perfil", () => {
    expect(planejarDia(HOJE, ctx()).kcalPrevistas).toBe(1800)
    expect(kcalPrevistas([])).toBe(0)
  })

  it("sem Plano na data: sem treino, sem refeições, kcal nula", () => {
    const dia = planejarDia(d("2026-06-01"), ctx())
    expect(dia.plano).toBeNull()
    expect(dia.kcalPrevistas).toBeNull()
    expect(dia.refeicoes).toEqual([])
  })

  it("o Plano do Registro vence o vigente (ADR-0015)", () => {
    const antigo = plano("plano-1", "2026-07-01", [])
    const novo = plano("plano-2", "2026-07-20", ["Segunda"])
    const r = registro("2026-07-27") // plano-1
    expect(planoDoDia(d("2026-07-27"), r, [antigo, novo])?.id).toBe("plano-1")
    expect(planoDoDia(d("2026-07-27"), null, [antigo, novo])?.id).toBe("plano-2")
  })

  it("cumprido = todas as refeições seguidas; treino feito só em dia de sessão", () => {
    const r = completo("2026-07-27", { treino_realizado: true })
    const dia = planejarDia(d("2026-07-27"), ctx({ registros: [r] }))
    expect(dia.cumprido).toBe(true)
    expect(dia.treinoFeito).toBe(true)

    const descanso = planejarDia(d("2026-07-26"), ctx({ registros: [completo("2026-07-26", { treino_realizado: true })] }))
    expect(descanso.treinoFeito).toBe(false)
  })

  it("atividades do dia em ordem de horário", () => {
    const as = [atividade("b", "2026-07-29", "19:00"), atividade("a", "2026-07-29", "07:00"), atividade("c", "2026-07-30", "07:00")]
    expect(planejarDia(HOJE, ctx({ atividades: as })).atividades.map((a) => a.id)).toEqual(["a", "b"])
  })
})

describe("resumo da semana", () => {
  it("treinos feitos/planejados, atividades e descansos", () => {
    const dias = planejarSemana(
      ctx({
        registros: [registro("2026-07-27", [], { treino_realizado: true }), registro("2026-07-28", [], { treino_realizado: false })],
        atividades: [atividade("a", "2026-07-26", "10:00"), atividade("b", "2026-07-31", "07:00")],
      }),
    )
    expect(dias.map((x) => x.data)).toEqual([
      "2026-07-26", "2026-07-27", "2026-07-28", "2026-07-29", "2026-07-30", "2026-07-31", "2026-08-01",
    ])
    expect(resumirSemanaPlanejada(dias)).toEqual({ treinosFeitos: 1, treinosPlanejados: 3, atividades: 2, descansos: 4 })
  })

  it("dia sem Plano não é treino nem descanso", () => {
    const dias = planejarSemana(ctx({ planos: [plano("plano-1", "2026-07-29")] }))
    expect(resumirSemanaPlanejada(dias).descansos).toBe(3) // qua, qui, sáb
  })

  it("semana cumprida: todos os dias até hoje cumpridos", () => {
    const registros = ["2026-07-26", "2026-07-27", "2026-07-28", "2026-07-29"].map((x) => completo(x))
    expect(semanaCumprida(planejarSemana(ctx({ registros })))).toBe(true)
    expect(semanaCumprida(planejarSemana(ctx({ registros: registros.slice(0, 3) })))).toBe(false)
    expect(semanaCumprida(planejarSemana(ctx({ planos: [] })))).toBe(false)
  })
})

describe("sessão sem exercícios", () => {
  // Terça (28) com a sessão vazia; segunda e sexta com treino.
  const base = plano()
  const vazio = { ...base, sessoes_treino: base.sessoes_treino.map((s) => (s.dia_da_semana === "Terca" ? { ...s, slots: [] } : s)) }
  const rotina = { treinos: [{ dia_da_semana: "Terca" as const, horario: "18:30", duracao_min: 55 }] }
  const registros = [registro("2026-07-28", [], { treino_realizado: true })]

  it("aparece com texto próprio, sem horário nem séries", () => {
    const { treino } = planejarDia(d("2026-07-28"), ctx({ planos: [vazio], rotina }))
    expect(treino).toMatchObject({ falta: "sem-exercicios", horario: null, duracao_min: null })
    expect(tituloDoTreino(treino!)).toBe("Treino · sem exercícios")
  })

  it("não conta como treino planejado nem feito", () => {
    const resumo = (p: Plano) => resumirSemanaPlanejada(planejarSemana(ctx({ planos: [p], registros })))
    expect(resumo(base)).toMatchObject({ treinosFeitos: 1, treinosPlanejados: 3, descansos: 4 })
    expect(resumo(vazio)).toMatchObject({ treinosFeitos: 0, treinosPlanejados: 2, descansos: 5 })
  })
})

describe("exercício que o app não conhece", () => {
  const semana = (exercicios: ReadonlyMap<string, Exercicio>) => planejarDia(d("2026-07-27"), ctx({ exercicios })).treino!

  it("todos: texto próprio, sem '0 séries', e o treino continua contando", () => {
    const treino = semana(new Map())
    expect(tituloDoTreino(treino)).toBe("Treino · exercícios indisponíveis")
    expect(detalheDoTreino(treino)).toBe("")
    expect(detalheDoTreino({ ...treino, duracao_min: 55 })).toBe("55 min")
    const registros = [registro("2026-07-27", [], { treino_realizado: true })]
    expect(resumirSemanaPlanejada(planejarSemana(ctx({ exercicios: new Map(), registros })))).toMatchObject({ treinosFeitos: 1, treinosPlanejados: 3 })
  })

  it("alguns: a Semana mostra o que conhece", () => {
    const treino = semana(new Map([...EXERCICIOS].slice(0, 1)))
    expect(tituloDoTreino(treino)).toBe("Treino · Peito")
    expect(detalheDoTreino(treino)).toBe("4 séries")
  })
})

describe("próximos dias", () => {
  it("os 4 dias seguintes; descanso quando não há nada", () => {
    const proximos = proximosDias(ctx())
    expect(proximos.map((p) => p.data)).toEqual(["2026-07-30", "2026-07-31", "2026-08-01", "2026-08-02"])
    expect(proximos[0].itens).toEqual([{ tipo: "descanso" }]) // quinta
    expect(proximos[1].itens[0].tipo).toBe("treino") // sexta
  })

  it("dia de descanso com atividade mostra só a atividade", () => {
    const proximos = proximosDias(ctx({ atividades: [atividade("a", "2026-08-02", "10:00", 90)] }))
    expect(proximos[3].itens).toEqual([{ tipo: "livre", atividade: atividade("a", "2026-08-02", "10:00", 90) }])
  })

  it("treino e atividade no mesmo dia: duas linhas por horário", () => {
    const rotina = { treinos: [{ dia_da_semana: "Sexta" as const, horario: "18:30", duracao_min: 60 }] }
    const proximos = proximosDias(ctx({ rotina, atividades: [atividade("a", "2026-07-31", "07:00")] }))
    expect(proximos[1].itens.map((i) => i.tipo)).toEqual(["livre", "treino"])
  })

  it("treino sem horário vem antes das atividades", () => {
    const proximos = proximosDias(ctx({ atividades: [atividade("a", "2026-07-31", "07:00")] }))
    expect(proximos[1].itens.map((i) => i.tipo)).toEqual(["treino", "livre"])
  })
})

describe("lista do dia", () => {
  it("refeições, treino e atividades por horário; treino sem horário no fim", () => {
    const dia = planejarDia(d("2026-07-27"), ctx({ atividades: [atividade("a", "2026-07-27", "10:00")] }))
    expect(itensDoDia(dia, null).map((i) => i.tipo)).toEqual(["refeicao", "livre", "refeicao", "refeicao", "treino"])
  })

  it("com horário na Rotina, o treino entra na ordem", () => {
    const rotina = { treinos: [{ dia_da_semana: "Segunda" as const, horario: "18:30", duracao_min: 55 }] }
    const dia = planejarDia(d("2026-07-27"), ctx({ rotina }))
    expect(itensDoDia(dia, null).map((i) => i.horario)).toEqual(["07:00", "12:30", "18:30", "20:00"])
  })

  it("status de cada refeição vem do Registro", () => {
    const dia = planejarDia(d("2026-07-27"), ctx({ registros: [registro("2026-07-27", [seguiu("cafe")])] }))
    const refeicoes = itensDoDia(dia, null).filter((i) => i.tipo === "refeicao")
    expect(refeicoes.map((i) => i.status)).toEqual(["Seguiu", null, null])
    expect(refeicoes.some((i) => i.atual)).toBe(false) // dia passado não tem "agora"
  })

  it("refeição de Plano antigo (sem porcao) não traz rótulo de porção", () => {
    const dia = planejarDia(d("2026-07-27"), ctx())
    const refeicoes = itensDoDia(dia, null).filter((i) => i.tipo === "refeicao")
    expect(refeicoes.length).toBeGreaterThan(0)
    expect(refeicoes.every((i) => i.porcao === null)).toBe(true)
  })

  it("hoje marca a refeição atual, com ou sem Registro", () => {
    const semRegistro = itensDoDia(planejarDia(HOJE, ctx()), "13:00")
    expect(semRegistro.find((i) => i.tipo === "refeicao" && i.atual)?.horario).toBe("12:30")

    const comRegistro = itensDoDia(planejarDia(HOJE, ctx({ registros: [registro("2026-07-29", [seguiu("almoco")])] })), "13:00")
    expect(comRegistro.find((i) => i.tipo === "refeicao" && i.atual)?.horario).toBe("07:00")
  })
})

describe("textos do treino", () => {
  it("título sem letra e detalhe com ou sem duração", () => {
    const t = { nome: "Peito e tríceps", totalSeries: 24, horario: "18:30", duracao_min: 55 }
    expect(tituloDoTreino(t)).toBe("Treino · Peito e tríceps")
    expect(detalheDoTreino(t)).toBe("24 séries · 55 min")
    expect(detalheDoTreino({ ...t, duracao_min: null })).toBe("24 séries")
    expect(tituloDoTreino({ ...t, nome: "" })).toBe("Treino")
  })
})
