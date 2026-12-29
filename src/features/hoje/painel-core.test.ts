import { describe, it, expect } from "vitest"
import {
  formatarEyebrow, horaDe, formatarLitros, contarCopos, consumoDoDia, kcalRestantes,
  refeicoesSeguidas, refeicaoAtual, proximaRefeicao, estadoDoDia, resumirTreino,
  avisoDeAusentes, subtituloDoDia, tituloDoDia, diasDaSemana, resumirSemana, sequenciaDeDias, formatarSequencia,
  rotuloPorcao, avisoDeDesvio, marcaDeDesvio,
} from "./painel-core"
import type {
  DiaDaSemana, Exercicio, ExercicioId, ISODate, ISOTimestamp, Plano, PlanoId, Refeicao,
  RegistroDeAderencia, RegistroDeRefeicao, RegistroId, SessaoTreino, UsuarioId,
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

const REFEICOES = [refeicao("cafe", "07:00"), refeicao("almoco", "12:30"), refeicao("lanche", "16:00"), refeicao("jantar", "20:00")]

function plano(id = "plano-1", inicio = "2026-07-01", refeicoes: readonly Refeicao[] = REFEICOES): Plano {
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
    perfis_refeicao: [{ dias: TODOS, refeicoes }],
    sessoes_treino: [],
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
const naoSeguiu = (id: string): RegistroDeRefeicao => ({ refeicao_id: id, status: "NaoSeguiu" })
const completo = (data: string) => registro(data, REFEICOES.map((r) => seguiu(r.id)))

describe("datas e horas", () => {
  it("eyebrow com dia da semana curto e mês abreviado", () => {
    expect(formatarEyebrow(HOJE)).toBe("Qua · 29 jul")
    expect(formatarEyebrow(d("2025-12-11"))).toBe("Qui · 11 dez")
    expect(formatarEyebrow(d("2026-03-01"))).toBe("Dom · 1 mar")
  })

  it("hora local em HH:MM", () => {
    expect(horaDe(new Date(2026, 6, 29, 9, 5))).toBe("09:05")
  })
})

describe("água", () => {
  it("litros com uma casa e vírgula", () => {
    expect(formatarLitros(1800)).toBe("1,8 L")
    expect(formatarLitros(0)).toBe("0,0 L")
    expect(formatarLitros(2660)).toBe("2,7 L")
  })

  it("copos de 250 ml: meta arredonda para cima, cheios só os inteiros", () => {
    expect(contarCopos(1800, 2800)).toEqual({ cheios: 7, total: 12 })
    expect(contarCopos(240, 2800)).toEqual({ cheios: 0, total: 12 })
    expect(contarCopos(5000, 2800)).toEqual({ cheios: 12, total: 12 })
    expect(contarCopos(-10, 2000)).toEqual({ cheios: 0, total: 8 })
  })
})

describe("consumo e kcal restantes", () => {
  it("soma só as refeições com Seguiu", () => {
    const r = registro("2026-07-29", [seguiu("cafe"), naoSeguiu("almoco")])
    expect(consumoDoDia(REFEICOES, r)).toEqual({ kcal: 400, proteina_g: 30, carboidrato_g: 40, gordura_g: 10 })
  })

  it("macros_reais têm precedência sobre a Opção", () => {
    const real = { kcal: 610, proteina_g: 20, carboidrato_g: 70, gordura_g: 25 }
    const r = registro("2026-07-29", [{ ...seguiu("cafe"), macros_reais: real }])
    expect(consumoDoDia(REFEICOES, r)).toEqual(real)
  })

  it("ignora entradas de refeições que não estão previstas", () => {
    const r = registro("2026-07-29", [seguiu("ceia-antiga")])
    expect(consumoDoDia(REFEICOES, r).kcal).toBe(0)
  })

  it("restantes nunca negativas; acima da meta é sinalizado", () => {
    expect(kcalRestantes(2000, 1500)).toEqual({ restantes: 500, acima: false })
    expect(kcalRestantes(2000, 2000)).toEqual({ restantes: 0, acima: false })
    expect(kcalRestantes(2000, 2300)).toEqual({ restantes: 0, acima: true })
  })
})

describe("refeição atual e próxima", () => {
  it("a última sem registro cujo horário já passou", () => {
    const r = registro("2026-07-29", [seguiu("cafe")])
    expect(refeicaoAtual(REFEICOES, r, "16:30")?.id).toBe("lanche")
    expect(refeicaoAtual(REFEICOES, r, "13:00")?.id).toBe("almoco")
  })

  it("sem nenhuma passada pendente, a próxima sem registro", () => {
    const r = registro("2026-07-29", [seguiu("cafe")])
    expect(refeicaoAtual(REFEICOES, r, "08:00")?.id).toBe("almoco")
    expect(refeicaoAtual(REFEICOES, registro("2026-07-29"), "05:00")?.id).toBe("cafe")
  })

  it("Não seguiu também é registro: não volta a ser a atual", () => {
    const r = registro("2026-07-29", [seguiu("cafe"), naoSeguiu("almoco")])
    expect(refeicaoAtual(REFEICOES, r, "13:00")?.id).toBe("lanche")
  })

  it("tudo registrado: nenhuma", () => {
    expect(refeicaoAtual(REFEICOES, completo("2026-07-29"), "21:00")).toBeNull()
  })

  it("próxima: a primeira sem registro depois da hora", () => {
    const r = registro("2026-07-29", [seguiu("cafe")])
    expect(proximaRefeicao(REFEICOES, r, "12:30")?.id).toBe("lanche")
    expect(proximaRefeicao(REFEICOES, r, "21:00")).toBeNull()
  })
})

describe("estadoDoDia", () => {
  it("dia com sessão e refeições incompletas: treino", () => {
    expect(estadoDoDia(REFEICOES, registro("2026-07-29", [seguiu("cafe")]), true)).toBe("treino")
  })

  it("sem sessão: descanso", () => {
    expect(estadoDoDia(REFEICOES, registro("2026-07-29"), false)).toBe("descanso")
  })

  it("cumprido exige todas as refeições e, com sessão, o treino feito", () => {
    expect(estadoDoDia(REFEICOES, completo("2026-07-29"), false)).toBe("cumprido")
    expect(estadoDoDia(REFEICOES, completo("2026-07-29"), true)).toBe("treino")
    expect(estadoDoDia(REFEICOES, { ...completo("2026-07-29"), treino_realizado: true }, true)).toBe("cumprido")
  })

  it("dia sem refeições previstas nunca é cumprido", () => {
    expect(estadoDoDia([], registro("2026-07-29"), false)).toBe("descanso")
  })

  it("conta refeições seguidas", () => {
    expect(refeicoesSeguidas(REFEICOES, registro("2026-07-29", [seguiu("cafe"), naoSeguiu("almoco")]))).toBe(1)
  })
})

describe("treino", () => {
  const ex = (id: string, nome: string, grupos: Exercicio["grupos_musculares"], series: number): Exercicio => ({
    id: id as ExercicioId, nome, grupos_musculares: grupos, series, repeticao: { tipo: "Faixa", min: 8, max: 10 },
  })
  const banco = new Map<string, Exercicio>([
    ["remada", ex("remada", "Remada curvada", ["Costas", "Biceps"], 4)],
    ["puxada", ex("puxada", "Puxada frontal", ["Costas"], 4)],
    ["rosca", ex("rosca", "Rosca direta", ["Biceps"], 3)],
  ])
  const slot = (ordem: number, exercicio: string) => ({
    id: `s${ordem}`, ordem, opcoes: [{ id: `o${ordem}`, exercicio_id: exercicio as ExercicioId }],
  })
  const sessao: SessaoTreino = {
    id: "sessao", dia_da_semana: "Quarta", tem_jj: false,
    slots: [slot(3, "rosca"), slot(1, "remada"), slot(2, "puxada"), slot(4, "sumiu")],
  }

  it("lista os exercícios na ordem dos slots, com prescrição e séries", () => {
    const resumo = resumirTreino(sessao, banco)
    expect(resumo.exercicios.map((e) => e.nome)).toEqual(["Remada curvada", "Puxada frontal", "Rosca direta"])
    expect(resumo.exercicios[0].prescricao).toBe("4 × 8–10")
    expect(resumo.totalSeries).toBe(11)
  })

  it("grupos: o principal de cada exercício, sem repetir", () => {
    expect(resumirTreino(sessao, banco).grupos).toBe("Costas e bíceps")
  })

  it("nome: Corpo inteiro só com peito, costas e pernas (os grupos seguem completos); senão, os grupos", () => {
    const com = (...grupos: Exercicio["grupos_musculares"]) =>
      resumirTreino(
        { ...sessao, slots: grupos.map((g, i) => slot(i + 1, g)) },
        new Map(grupos.map((g) => [g as string, ex(g, g, [g], 3)])),
      )
    const inteiro = com("Costas", "Peito", "Quadriceps")
    expect(inteiro).toMatchObject({ nome: "Corpo inteiro", grupos: "Costas, peito e quadríceps" })
    expect(subtituloDoDia(inteiro, 5)).toBe("Corpo inteiro · 3 exercícios")
    expect(com("Isquiotibiais", "Costas", "Peito").nome).toBe("Corpo inteiro")

    // Falta peito (o sábado do treino padrão), pernas ou costas.
    expect(com("Quadriceps", "Isquiotibiais", "Panturrilha", "Abdomen", "Costas").nome)
      .toBe("Quadríceps, isquiotibiais, panturrilha, abdômen e costas")
    expect(com("Peito", "Costas", "Ombros", "Biceps", "Triceps").nome).toBe("Peito, costas, ombros, bíceps e tríceps")
    expect(com("Peito", "Costas", "Panturrilha").nome).toBe("Peito, costas e panturrilha")
    expect(com("Peito", "Quadriceps").nome).toBe("Peito e quadríceps")
  })

  it("sessão vazia: título e subtítulo próprios; cumprido só com as refeições", () => {
    const vazio = resumirTreino({ ...sessao, slots: [] }, banco)
    expect(vazio).toMatchObject({ semExercicios: true, exercicios: [], totalSeries: 0 })
    expect(resumirTreino(sessao, banco).semExercicios).toBe(false)
    expect(tituloDoDia("descanso", vazio)).toBe("Dia sem exercícios")
    expect(tituloDoDia("cumprido", vazio)).toBe("Dia cumprido")
    expect(tituloDoDia("descanso", null)).toBe("Dia de descanso")
    expect(tituloDoDia("treino", resumirTreino(sessao, banco))).toBe("Dia de treino")
    expect(subtituloDoDia(vazio, 5)).toBe("Sem treino · 5 refeições previstas")
  })

  it("exercício que o app não conhece: conta os ausentes e avisa, no singular e no plural", () => {
    const com = (...ids: string[]) => resumirTreino({ ...sessao, slots: ids.map((id, i) => slot(i + 1, id)) }, banco)
    const FIM = "nesta versão do app. Atualize o app para ver."
    expect(avisoDeAusentes(com("remada", "rosca"))).toBeNull()
    expect(com("remada", "sumiu")).toMatchObject({ ausentes: 1, semExercicios: false, totalSeries: 4 })
    expect(avisoDeAusentes(com("remada", "sumiu"))).toBe(`1 exercício não aparece ${FIM}`)
    expect(avisoDeAusentes(com("sumiu", "remada", "sumiu-2"))).toBe(`2 exercícios não aparecem ${FIM}`)
    expect(avisoDeAusentes(com("sumiu", "sumiu-2"))).toBe(`Os exercícios deste treino não aparecem ${FIM}`)
    expect(avisoDeAusentes(com())).toBeNull()
  })

  it("todos desconhecidos: há treino, então o subtítulo não diz 'Sem treino'", () => {
    const todos = resumirTreino({ ...sessao, slots: [slot(1, "sumiu")] }, banco)
    expect(todos.nome).toBe("")
    expect(tituloDoDia("treino", todos)).toBe("Dia de treino")
    expect(subtituloDoDia(todos, 5)).toBe("5 refeições previstas")
  })

  it("subtítulo: nome e contagem; sem sessão, as refeições previstas", () => {
    expect(subtituloDoDia(resumirTreino(sessao, banco), 5)).toBe("Costas e bíceps · 3 exercícios")
    expect(subtituloDoDia(null, 5)).toBe("Sem treino · 5 refeições previstas")
    expect(subtituloDoDia(null, 1)).toBe("Sem treino · 1 refeição prevista")
  })
})

describe("semana", () => {
  it("de domingo a sábado", () => {
    expect(diasDaSemana(HOJE)).toEqual([
      "2026-07-26", "2026-07-27", "2026-07-28", "2026-07-29", "2026-07-30", "2026-07-31", "2026-08-01",
    ])
  })

  it("% de refeições seguidas; passado sem registro é 0; futuro sem dado", () => {
    const registros = [
      completo("2026-07-26"),
      registro("2026-07-27", [seguiu("cafe")]),
      registro("2026-07-29", [seguiu("cafe"), seguiu("almoco")]),
    ]
    const semana = resumirSemana(HOJE, registros, [plano()])
    expect(semana.map((s) => s.valor)).toEqual([100, 25, 0, 50, null, null, null])
    expect(semana.filter((s) => s.hoje).map((s) => s.data)).toEqual(["2026-07-29"])
  })

  it("dia antes do primeiro Plano: sem dado", () => {
    const semana = resumirSemana(HOJE, [], [plano("plano-1", "2026-07-28")])
    expect(semana.map((s) => s.valor)).toEqual([null, null, 0, 0, null, null, null])
  })
})

describe("sequência", () => {
  const planos = [plano()]

  it("conta para trás a partir de ontem até o primeiro dia incompleto", () => {
    const registros = [registro("2026-07-25", [seguiu("cafe")]), completo("2026-07-26"), completo("2026-07-27"), completo("2026-07-28")]
    expect(sequenciaDeDias(HOJE, registros, planos)).toBe(3)
  })

  it("hoje em andamento não quebra; hoje completo soma", () => {
    const base = [completo("2026-07-27"), completo("2026-07-28")]
    expect(sequenciaDeDias(HOJE, [...base, registro("2026-07-29", [seguiu("cafe")])], planos)).toBe(2)
    expect(sequenciaDeDias(HOJE, [...base, completo("2026-07-29")], planos)).toBe(3)
  })

  it("um dia sem registro quebra; treino e água não entram", () => {
    const registros = [completo("2026-07-26"), { ...completo("2026-07-28"), treino_realizado: false, agua_consumida_ml: 0 }]
    expect(sequenciaDeDias(HOJE, registros, planos)).toBe(1)
  })

  it("rótulo no singular e no plural", () => {
    expect(formatarSequencia(1)).toBe("1 dia seguido")
    expect(formatarSequencia(12)).toBe("12 dias seguidos")
  })
})

// ─── Fator de porção e aviso de desvio (ADR-0011) ─────────────────────────────

function refeicaoComPorcao(id: string, kcal: number, porcao?: number): Refeicao {
  const r = refeicao(id, "08:00", kcal)
  return porcao === undefined ? r : { ...r, opcoes: [{ ...r.opcoes[0], porcao }] }
}

describe("rotuloPorcao", () => {
  it("mostra o fator com vírgula quando ≠ 1", () => {
    expect(rotuloPorcao(refeicaoComPorcao("a", 400, 1.25).opcoes[0])).toBe("porção ×1,25")
    expect(rotuloPorcao(refeicaoComPorcao("a", 400, 0.7).opcoes[0])).toBe("porção ×0,7")
    expect(rotuloPorcao(refeicaoComPorcao("a", 400, 1.5).opcoes[0])).toBe("porção ×1,5")
  })

  it("não mostra nada para porção 1, Plano antigo (sem o campo) ou sem opção", () => {
    expect(rotuloPorcao(refeicaoComPorcao("a", 400, 1).opcoes[0])).toBeNull()
    expect(rotuloPorcao(refeicaoComPorcao("a", 400).opcoes[0])).toBeNull()
    expect(rotuloPorcao(undefined)).toBeNull()
  })
})

describe("avisoDeDesvio", () => {
  it("dentro de ±3% da meta: sem aviso", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 1950, 1.2)], 2000)).toBeNull()
    expect(avisoDeDesvio([refeicaoComPorcao("a", 2060, 1.2)], 2000)).toBeNull()
  })

  it("Plano novo no limite de porção: cita o limite", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 1500, 1.5)], 2000)).toBe(
      "Cardápio ~500 kcal (25%) abaixo da meta (limite de porção ×1,5).",
    )
  })

  it("limite inferior, acima da meta", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 2500, 0.7)], 2000)).toBe(
      "Cardápio ~500 kcal (25%) acima da meta (limite de porção ×0,7).",
    )
  })

  it("Plano antigo (sem porcao), abaixo: manda gerar um novo plano em Perfil, sem citar limite de porção", () => {
    const aviso = avisoDeDesvio([refeicaoComPorcao("a", 1500)], 2000)
    expect(aviso).toBe(
      "Este plano soma ~500 kcal a menos que a meta. Foi gerado antes da correção; gere um novo plano em Perfil.",
    )
    expect(aviso).not.toContain("limite de porção")
  })

  it("Plano antigo, acima da meta: 'a mais'", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 2500)], 2000)).toBe(
      "Este plano soma ~500 kcal a mais que a meta. Foi gerado antes da correção; gere um novo plano em Perfil.",
    )
  })

  it("Plano antigo dentro da tolerância: sem aviso", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 1990)], 2000)).toBeNull()
  })

  it("Plano novo mantém o texto com percentual (sem a frase do Plano antigo)", () => {
    const aviso = avisoDeDesvio([refeicaoComPorcao("a", 1500, 1.5)], 2000)
    expect(aviso).not.toContain("Foi gerado antes da correção")
  })

  it("milhar em pt-BR", () => {
    expect(avisoDeDesvio([refeicaoComPorcao("a", 1581)], 3357)).toBe(
      "Este plano soma ~1.776 kcal a menos que a meta. Foi gerado antes da correção; gere um novo plano em Perfil.",
    )
  })

  it("sem refeições: sem aviso", () => {
    expect(avisoDeDesvio([], 2000)).toBeNull()
  })
})

describe("marcaDeDesvio (cartão de dia da Semana)", () => {
  it("fora da tolerância, abaixo: −N% e rótulo por extenso", () => {
    expect(marcaDeDesvio([refeicaoComPorcao("a", 2372, 1.5)], 3357)).toEqual({
      texto: "−29%",
      rotulo: "cardápio 29% abaixo da meta",
    })
  })

  it("fora da tolerância, acima: +N% e 'acima da meta'", () => {
    expect(marcaDeDesvio([refeicaoComPorcao("a", 2500, 0.7)], 2000)).toEqual({
      texto: "+25%",
      rotulo: "cardápio 25% acima da meta",
    })
  })

  it("dentro da tolerância (±3%): nada", () => {
    expect(marcaDeDesvio([refeicaoComPorcao("a", 1940, 1.1)], 2000)).toBeNull()
    expect(marcaDeDesvio([refeicaoComPorcao("a", 2060, 1.1)], 2000)).toBeNull()
  })

  it("exatamente na tolerância (3%) não marca; um pouco além marca", () => {
    expect(marcaDeDesvio([refeicaoComPorcao("a", 1940)], 2000)).toBeNull()
    expect(marcaDeDesvio([refeicaoComPorcao("a", 1939)], 2000)?.texto).toBe("−3%")
  })

  it("Plano antigo também marca (vale para todos os Planos)", () => {
    expect(marcaDeDesvio([refeicaoComPorcao("a", 1581)], 3357)?.texto).toBe("−53%")
  })

  it("sem refeições: nada", () => {
    expect(marcaDeDesvio([], 2000)).toBeNull()
  })
})
