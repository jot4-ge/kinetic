import { describe, it, expect } from "vitest"
import {
  DIAS_CONSTANCIA, aderenciaDoPeriodo, descreverDiaConstancia, descricaoDoGrafico, diasDeConstancia,
  formatarPeriodo, formatarPontos, formatarVariacao, intervaloAnterior, intervaloDoPeriodo, mediaMovel,
  pesoDoPeriodo, resumirAderencia, resumirKcal, resumirTreinos, rotulosDoEixo, subtituloDoPeso,
} from "./progresso-core"
import type {
  DiaDaSemana, ExercicioId, ISODate, ISOTimestamp, Plano, PlanoId, Refeicao, RegistroDeAderencia, RegistroDePeso,
  RegistroDeRefeicao, RegistroId, RegistroPesoId, UsuarioId,
} from "@/types"

const d = (s: string) => s as ISODate

// 2026-07-29 é uma QUARTA-feira.
const HOJE = d("2026-07-29")
const TODOS: readonly DiaDaSemana[] = ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"]

function refeicao(id: string, kcal: number): Refeicao {
  return {
    id,
    nome: id,
    horario: "12:00",
    opcoes: [{ id: `${id}-op`, descricao: "opção", macros: { kcal, proteina_g: 30, carboidrato_g: 40, gordura_g: 10 } }],
  }
}

const REFEICOES = [refeicao("cafe", 500), refeicao("almoco", 700), refeicao("jantar", 600)]

// Segunda, Terça e Sexta com treino; o resto, descanso.
function plano(
  id = "plano-1",
  inicio = "2026-07-01",
  dias: DiaDaSemana[] = ["Segunda", "Terca", "Sexta"],
  meta_calorica_diaria = 2000,
): Plano {
  return {
    id: id as PlanoId,
    usuario_id: "usuario-local" as UsuarioId,
    autor_id: "usuario-local" as UsuarioId,
    vigencia: { status: "ativo", inicio: d(inicio) },
    objetivo: "Manutencao",
    meta_calorica_diaria,
    meta_proteina_diaria_g: 150,
    meta_carboidrato_diaria_g: 200,
    meta_gordura_diaria_g: 60,
    meta_agua_diaria_ml: 2800,
    perfis_refeicao: [{ dias: TODOS, refeicoes: REFEICOES }],
    sessoes_treino: dias.map((dia) => ({ id: `s-${dia}`, dia_da_semana: dia, 
      slots: [{ id: "sl", ordem: 1, opcoes: [{ id: "o", exercicio_id: "supino" as ExercicioId }] }], tem_jj: false,
    })),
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

function peso(data: string, peso_kg: number): RegistroDePeso {
  return {
    id: `peso-${data}` as RegistroPesoId,
    usuario_id: "usuario-local" as UsuarioId,
    data: d(data),
    peso_kg,
    criado_em: `${data}T08:00:00.000Z` as ISOTimestamp,
    editado_em: null,
  }
}

const SETE_DIAS = intervaloDoPeriodo(HOJE, "7D")

// ─── Período ────────────────────────────────────────────────────────────────

describe("período", () => {
  it("os últimos N dias terminando hoje", () => {
    expect(intervaloDoPeriodo(HOJE, "7D")).toEqual({ de: "2026-07-23", ate: HOJE, dias: 7 })
    expect(intervaloDoPeriodo(HOJE, "30D")).toEqual({ de: "2026-06-30", ate: HOJE, dias: 30 })
    expect(intervaloDoPeriodo(HOJE, "90D").dias).toBe(90)
    expect(intervaloDoPeriodo(HOJE, "1A")).toEqual({ de: "2025-07-30", ate: HOJE, dias: 365 })
  })

  it("o período anterior tem o mesmo tamanho e termina na véspera", () => {
    expect(intervaloAnterior(SETE_DIAS)).toEqual({ de: "2026-07-16", ate: "2026-07-22", dias: 7 })
  })

  it("rótulo do período, com o ano só quando atravessa o ano", () => {
    expect(formatarPeriodo({ de: d("2026-11-12"), ate: d("2026-12-11"), dias: 30 })).toBe("12 nov – 11 dez")
    expect(formatarPeriodo({ de: d("2026-12-20"), ate: d("2027-01-18"), dias: 30 })).toBe("20 dez 2026 – 18 jan 2027")
  })
})

// ─── Peso ───────────────────────────────────────────────────────────────────

describe("média móvel", () => {
  const pesos = [peso("2026-07-20", 80), peso("2026-07-23", 79), peso("2026-07-26", 78)]

  it("média das pesagens nos 7 dias corridos até a data", () => {
    expect(mediaMovel(pesos, d("2026-07-26"))).toBe(79)
    expect(mediaMovel(pesos, d("2026-07-29"))).toBe(78.5)
  })

  it("sem pesagem na janela, não há média", () => {
    expect(mediaMovel(pesos, d("2026-07-10"))).toBeNull()
    expect(mediaMovel([], HOJE)).toBeNull()
  })
})

describe("peso do período", () => {
  const pesos = [peso("2026-07-29", 77), peso("2026-07-20", 80), peso("2026-07-26", 78), peso("2026-07-23", 79)]

  it("pesagens e média do período; a janela olha para trás do início", () => {
    const p = pesoDoPeriodo(pesos, SETE_DIAS)
    expect(p.pesagens.map((x) => [x.data, x.x, x.valor])).toEqual([
      ["2026-07-23", 0, 79],
      ["2026-07-26", 3, 78],
      ["2026-07-29", 6, 77],
    ])
    expect(p.media.map((x) => x.valor)).toEqual([79.5, 79, 78])
    expect(p.atual).toBe(78)
    expect(p.variacao).toBe(-1.5)
    expect(p.dominioX).toEqual([0, 6])
    expect(p.ultimaPesagem?.data).toBe("2026-07-29")
  })

  it("poucas pesagens: uma no período não tem variação, e o eixo começa nela", () => {
    const p = pesoDoPeriodo([peso("2026-07-27", 78)], SETE_DIAS)
    expect(p.atual).toBe(78)
    expect(p.variacao).toBeNull()
    expect(p.dominioX).toEqual([4, 6])
  })

  it("período sem pesagens guarda a última de antes", () => {
    const p = pesoDoPeriodo([peso("2026-07-01", 81)], SETE_DIAS)
    expect(p.atual).toBeNull()
    expect(p.variacao).toBeNull()
    expect(p.pesagens).toEqual([])
    expect(p.ultimaPesagem?.peso_kg).toBe(81)
  })

  it("variação com sinal tipográfico e uma casa", () => {
    expect(formatarVariacao(-0.6)).toBe("−0,6 kg")
    expect(formatarVariacao(1.25)).toBe("+1,3 kg")
    expect(formatarVariacao(0.04)).toBe("0,0 kg")
  })

  it("subtítulo: variação do período, ou convite a pesar", () => {
    expect(subtituloDoPeso(pesoDoPeriodo(pesos, SETE_DIAS), SETE_DIAS)).toBe("−1,5 kg em 7 dias")
    expect(subtituloDoPeso(pesoDoPeriodo([], SETE_DIAS), SETE_DIAS)).toBe("Registre seu peso para acompanhar a tendência")
    expect(subtituloDoPeso(pesoDoPeriodo([peso("2026-07-27", 78)], SETE_DIAS), SETE_DIAS)).toBe(
      "Registre mais pesagens para ver a tendência",
    )
  })

  it("resumo em texto do gráfico: valor atual, variação e pesagens", () => {
    expect(descricaoDoGrafico(pesoDoPeriodo(pesos, SETE_DIAS), SETE_DIAS)).toBe(
      "Peso, média móvel de 7 dias: 78,0 kg; −1,5 kg em 7 dias; 3 pesagens no período",
    )
    expect(descricaoDoGrafico(pesoDoPeriodo([], SETE_DIAS), SETE_DIAS)).toBe("Peso: sem pesagens em 7 dias")
  })

  it("rótulos do eixo: as pontas e até duas marcas no meio", () => {
    const trinta = intervaloDoPeriodo(HOJE, "30D")
    expect(rotulosDoEixo(trinta, [0, 29])).toEqual([
      { x: 0, texto: "30 jun" },
      { x: 10, texto: "10 jul" },
      { x: 19, texto: "19 jul" },
      { x: 29, texto: "29 jul" },
    ])
    expect(rotulosDoEixo(SETE_DIAS, [4, 6]).map((r) => r.x)).toEqual([4, 5, 6])
    expect(rotulosDoEixo(SETE_DIAS, [6, 6])).toEqual([{ x: 6, texto: "29 jul" }])
  })
})

// ─── Aderência, treinos e kcal ────────────────────────────────────────────────

describe("aderência do período (regra da Hoje)", () => {
  const registros = [completo("2026-07-27"), completo("2026-07-28"), registro("2026-07-29", [seguiu("cafe")])]

  it("dia com Plano e sem Registro conta 0%", () => {
    // 23–26 sem registro (0), 27 e 28 completos (1), 29 com 1 de 3.
    expect(aderenciaDoPeriodo(SETE_DIAS, { hoje: HOJE, registros, planos: [plano()] })).toBe(33)
  })

  it("dia antes do primeiro Plano não entra na conta", () => {
    expect(aderenciaDoPeriodo(SETE_DIAS, { hoje: HOJE, registros, planos: [plano("plano-1", "2026-07-26")] })).toBe(58)
  })

  it("período sem nenhum dia com Plano não tem aderência", () => {
    expect(aderenciaDoPeriodo(SETE_DIAS, { hoje: HOJE, registros: [], planos: [plano("plano-1", "2026-08-01")] })).toBeNull()
  })

  it("+N pts compara com o período anterior; sem período anterior, nada", () => {
    expect(resumirAderencia(SETE_DIAS, { hoje: HOJE, registros, planos: [plano()] })).toEqual({ pct: 33, deltaPts: 33 })
    expect(resumirAderencia(SETE_DIAS, { hoje: HOJE, registros, planos: [plano("plano-1", "2026-07-26")] }).deltaPts).toBeNull()
  })

  it("pontos com sinal e plural", () => {
    expect(formatarPontos(3)).toBe("+3 pts")
    expect(formatarPontos(-1)).toBe("−1 pt")
    expect(formatarPontos(0)).toBe("igual ao período anterior")
  })
})

describe("treinos do período", () => {
  it("previstos pelo Plano do dia; feitos pelo Registro", () => {
    const registros = [
      registro("2026-07-24", [], { treino_realizado: true }),
      completo("2026-07-27", { treino_realizado: true }),
      registro("2026-07-29", [], { treino_realizado: true }), // quarta: sem Sessão prevista
    ]
    // 24 (sex), 27 (seg) e 28 (ter) previstos.
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, registros, planos: [plano()] })).toEqual({ planejados: 3, feitos: 2 })
  })

  it("troca de era no período: cada dia usa o seu Plano", () => {
    const planos = [plano(), plano("plano-2", "2026-07-27", ["Quarta"])]
    // 24 (sex, plano-1) e 29 (qua, plano-2).
    expect(resumirTreinos(SETE_DIAS, { hoje: HOJE, registros: [], planos })).toEqual({ planejados: 2, feitos: 0 })
  })
})

describe("dia com Sessão sem exercícios", () => {
  // Segunda e sexta com treino, terça vazia: só a terça sai da conta.
  const vazio = (): Plano => {
    const p = plano()
    return { ...p, sessoes_treino: p.sessoes_treino.map((s) => (s.dia_da_semana === "Terca" ? { ...s, slots: [] } : s)) }
  }
  const registros = [completo("2026-07-27", { treino_realizado: true }), registro("2026-07-28", [], { treino_realizado: true })]
  const ctx = (p: Plano) => ({ hoje: HOJE, registros, planos: [p] })

  it("não conta como planejado nem como feito", () => {
    expect(resumirTreinos(SETE_DIAS, ctx(plano()))).toEqual({ planejados: 3, feitos: 2 })
    expect(resumirTreinos(SETE_DIAS, ctx(vazio()))).toEqual({ planejados: 2, feitos: 1 })
  })

  it("a Aderência não muda: só mede refeições", () => {
    expect(aderenciaDoPeriodo(SETE_DIAS, ctx(vazio()))).toBe(aderenciaDoPeriodo(SETE_DIAS, ctx(plano())))
  })

  it("Constância: sem arco de treino, com o texto próprio", () => {
    const terca = diasDeConstancia(ctx(vazio())).find((x) => x.data === "2026-07-28")!
    expect(terca.treino).toBeNull()
    expect(descreverDiaConstancia(terca)).toContain("sem exercícios")
  })
})

describe("kcal média do período", () => {
  it("média dos dias com refeição seguida, contra a meta do Plano", () => {
    const registros = [completo("2026-07-27"), completo("2026-07-28"), registro("2026-07-26", [{ refeicao_id: "cafe", status: "NaoSeguiu" }])]
    expect(resumirKcal(SETE_DIAS, { hoje: HOJE, registros, planos: [plano()] })).toEqual({
      media: 1800,
      meta: 2000,
      metaVaria: false,
      dias: 2,
    })
  })

  it("troca de era: a meta é a média das metas dos dias contados", () => {
    const planos = [plano(), plano("plano-2", "2026-07-29", ["Quarta"], 2500)]
    const registros = [
      completo("2026-07-27"),
      completo("2026-07-28"),
      registro("2026-07-29", [seguiu("cafe")], { plano_id: "plano-2" as PlanoId }),
    ]
    expect(resumirKcal(SETE_DIAS, { hoje: HOJE, registros, planos })).toEqual({
      media: 1367,
      meta: 2167,
      metaVaria: true,
      dias: 3,
    })
  })

  it("sem dias com refeição seguida, sem média", () => {
    expect(resumirKcal(SETE_DIAS, { hoje: HOJE, registros: [], planos: [plano()] }).media).toBeNull()
  })
})

// ─── Constância ──────────────────────────────────────────────────────────────

describe("Constância", () => {
  const registros = [
    completo("2026-07-27", { treino_realizado: true, agua_consumida_ml: 3200 }),
    registro("2026-07-28", [seguiu("cafe")], { agua_consumida_ml: 1400 }),
  ]
  const dias = diasDeConstancia({ hoje: HOJE, registros, planos: [plano()] })
  const dia = (data: string) => dias.find((x) => x.data === data)!

  it("os últimos 28 dias, terminando hoje", () => {
    expect(dias).toHaveLength(DIAS_CONSTANCIA)
    expect(dias[0].data).toBe("2026-07-02")
    expect(dias[27]).toMatchObject({ data: HOJE, hoje: true })
  })

  it("um arco por meta: refeições, treino (só se previsto) e água (limitada a 100%)", () => {
    expect(dia("2026-07-27")).toMatchObject({ refeicoes: 1, treino: true, agua: 1, temRegistro: true })
    expect(dia("2026-07-28")).toMatchObject({ refeicoes: 1 / 3, treino: false, agua: 0.5 })
  })

  it("dia passado sem Registro: tudo zerado, descanso sem arco de treino", () => {
    expect(dia("2026-07-26")).toMatchObject({ temPlano: true, temRegistro: false, refeicoes: 0, treino: null, agua: 0 })
  })

  it("dia sem Plano: sem arcos", () => {
    const semPlano = diasDeConstancia({ hoje: HOJE, registros: [], planos: [plano("plano-1", "2026-07-10")] })
    expect(semPlano[0]).toMatchObject({ temPlano: false, refeicoes: null, treino: null, agua: null })
  })

  it("texto alternativo de cada dia", () => {
    expect(descreverDiaConstancia(dia("2026-07-27"))).toBe("27 jul: refeições 100%, treino feito, água 100%")
    expect(descreverDiaConstancia(dia("2026-07-28"))).toBe("28 jul: refeições 33%, treino não feito, água 50%")
    expect(descreverDiaConstancia(dia("2026-07-26"))).toBe("26 jul, sem registro: refeições 0%, descanso, água 0%")
    expect(descreverDiaConstancia(dia(HOJE))).toBe("29 jul, hoje: refeições 0%, descanso, água 0%")
    const semPlano = diasDeConstancia({ hoje: HOJE, registros: [], planos: [plano("plano-1", "2026-07-10")] })
    expect(descreverDiaConstancia(semPlano[0])).toBe("2 jul, sem Plano")
  })
})
