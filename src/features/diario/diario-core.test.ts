import { describe, it, expect } from "vitest"
import {
  AGRUPAR_SEM_REGISTRO, alcanceDoDiario, chaveDoMes, intervaloDoMes, lerChaveMes, mesAnteriorDaChave, montarDiario,
  descreverDia, descreverMetas, lerEstadoDoDiario, descreverSemRegistro, mesAbreviado, mesPorExtenso, nomeDoMes, periodoDaEra, resumirMesDoDiario,
  textoDaAtividade, textoDoTreino, tituloDoDia, tituloDoIntervalo,
  type DiaDoDiario, type DiasSemRegistro, type FontesDoDiario, type MesDoDiario, type SeparadorDeEra,
} from "./diario-core"
import type {
  AtividadeLivre, AtividadeLivreId, DiaDaSemana, Exercicio, ExercicioId, ISODate, ISOTimestamp, Plano, PlanoId, Refeicao,
  RegistroDeAderencia, RegistroDePeso, RegistroDeRefeicao, RegistroId, RegistroPesoId, UsuarioId,
} from "@/types"

const d = (s: string) => s as ISODate
const U = "usuario-local" as UsuarioId
const TODOS: readonly DiaDaSemana[] = ["Domingo", "Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado"]

// 2026-12-11 é uma SEXTA-feira (as imagens de referência dizem "Qui 11 dez", mas o
// calendário de 2026 discorda; vale a data).
const HOJE = d("2026-12-11")

function refeicao(id: string): Refeicao {
  return {
    id,
    nome: id,
    horario: "12:00",
    opcoes: [{ id: `${id}-op`, descricao: "opção", macros: { kcal: 500, proteina_g: 30, carboidrato_g: 40, gordura_g: 10 } }],
  }
}
const REFEICOES = ["r1", "r2", "r3", "r4", "r5"].map(refeicao)

const SUPINO = { id: "supino" as ExercicioId, nome: "Supino", grupos_musculares: ["Peito"], series: 4, repeticao: { tipo: "Fixo", valor: 10 } } as unknown as Exercicio
const EXERCICIOS = new Map<string, Exercicio>([["supino", SUPINO]])

// Treino na Segunda, Terça, Quinta e Sexta (com supino); o resto, descanso.
function plano(id: string, inicio: string, fim: string | null, objetivo: Plano["objetivo"] = "Bulk"): Plano {
  const base = {
    id: id as PlanoId,
    usuario_id: U,
    autor_id: U,
    objetivo,
    meta_calorica_diaria: 2500,
    meta_proteina_diaria_g: 160,
    meta_carboidrato_diaria_g: 300,
    meta_gordura_diaria_g: 70,
    meta_agua_diaria_ml: 2800,
    perfis_refeicao: [{ dias: TODOS, refeicoes: REFEICOES }],
    sessoes_treino: (["Segunda", "Terca", "Quinta", "Sexta"] as DiaDaSemana[]).map((dia) => ({
      id: `s-${dia}`,
      dia_da_semana: dia,
      slots: [{ id: "sl", ordem: 1, opcoes: [{ id: "o", exercicio_id: "supino" as ExercicioId }] }],
      tem_jj: false,
    })),
    checklist_template: [],
    criado_em: `${inicio}T10:00:00.000Z` as ISOTimestamp,
  }
  return fim === null
    ? ({ ...base, vigencia: { status: "ativo", inicio: d(inicio) } } as Plano)
    : ({ ...base, vigencia: { status: "arquivado", inicio: d(inicio), fim: d(fim) } } as Plano)
}

// Era 1: Bulk de 6 jul a 3 nov (arquivada no dia em que a era 2 começou).
const ERA1 = plano("era-1", "2026-07-06", "2026-11-03", "Bulk")
const ERA2 = plano("era-2", "2026-11-03", null, "Cutting")
const PLANOS = [ERA1, ERA2]

const seguiu = (id: string): RegistroDeRefeicao => ({ refeicao_id: id, status: "Seguiu", opcao_seguida_id: `${id}-op` })

function registro(data: string, seguidas: number, extra: Partial<RegistroDeAderencia> = {}): RegistroDeAderencia {
  return {
    id: `reg-${data}` as RegistroId,
    usuario_id: U,
    plano_id: (data >= "2026-11-03" ? "era-2" : "era-1") as PlanoId,
    data: d(data),
    editado_em: null,
    registros_refeicao: REFEICOES.slice(0, seguidas).map((r) => seguiu(r.id)),
    agua_consumida_ml: 2240,
    treino_realizado: null,
    jj_realizado: null,
    checklist: {},
    registros_exercicio: [],
    ...extra,
  }
}

function atividade(data: string, horario = "20:00", duracao_min = 60): AtividadeLivre {
  return {
    id: `atv-${data}-${horario}` as AtividadeLivreId,
    usuario_id: U,
    data: d(data),
    atividade: { tipo: "JiuJitsu" },
    horario,
    duracao_min,
    criado_em: `${data}T08:00:00.000Z` as ISOTimestamp,
    editado_em: null,
  }
}

function peso(data: string, peso_kg: number): RegistroDePeso {
  return { id: `peso-${data}` as RegistroPesoId, usuario_id: U, data: d(data), peso_kg, criado_em: `${data}T08:00:00.000Z` as ISOTimestamp, editado_em: null }
}

function fontes(parcial: Partial<FontesDoDiario> = {}): FontesDoDiario {
  return { hoje: HOJE, planos: PLANOS, registros: [], atividades: [], pesos: [], exercicios: EXERCICIOS, ...parcial }
}

const linhas = (mes: MesDoDiario) => mes.blocos.flatMap((b) => (b.tipo === "linhas" ? b.linhas : []))
const dia = (meses: MesDoDiario[], data: string) =>
  meses.flatMap(linhas).find((l): l is DiaDoDiario => l.tipo === "dia" && l.data === data)

describe("meses", () => {
  it("chave, mês anterior, leitura de ?mes= e intervalo limitado", () => {
    expect(chaveDoMes(d("2026-12-11"))).toBe("2026-12")
    expect(mesAnteriorDaChave("2026-01")).toBe("2025-12")
    expect(mesAnteriorDaChave("2026-11")).toBe("2026-10")
    expect(lerChaveMes("2026-11")).toBe("2026-11")
    for (const invalido of ["2026-13", "2026-00", "2026-1", "x", null, 202611]) expect(lerChaveMes(invalido)).toBeNull()
    expect(intervaloDoMes("2026-07", d("2026-07-06"), HOJE)).toEqual({ de: "2026-07-06", ate: "2026-07-31" })
    expect(intervaloDoMes("2026-12", d("2026-07-06"), HOJE)).toEqual({ de: "2026-12-01", ate: "2026-12-11" })
    expect(intervaloDoMes("2027-01", d("2026-07-06"), HOJE)).toBeNull()
    expect(nomeDoMes("2026-12")).toBe("Dezembro")
  })
})

describe("alcanceDoDiario", () => {
  it("sem Plano: Diário vazio", () => {
    expect(alcanceDoDiario([], HOJE, null)).toBeNull()
  })

  it("inteiro: do início da jornada até hoje; era desconhecida vale o inteiro", () => {
    expect(alcanceDoDiario(PLANOS, HOJE, null)).toEqual({ de: "2026-07-06", ate: HOJE, era: null })
    expect(alcanceDoDiario(PLANOS, HOJE, "nao-existe")).toEqual({ de: "2026-07-06", ate: HOJE, era: null })
  })

  it("filtrado pela era: a vigência, com o fim exibido (véspera da era seguinte)", () => {
    expect(alcanceDoDiario(PLANOS, HOJE, "era-1")).toEqual({
      de: "2026-07-06",
      ate: "2026-11-02",
      era: { planoId: "era-1", numero: 1, objetivo: "Bulk", inicio: "2026-07-06", fim: "2026-11-02" },
    })
    expect(alcanceDoDiario(PLANOS, HOJE, "era-2")?.era).toMatchObject({ numero: 2, fim: null })
    expect(alcanceDoDiario(PLANOS, HOJE, "era-2")).toMatchObject({ de: "2026-11-03", ate: HOJE })
  })
})

describe("montarDiario", () => {
  it("do mais recente ao mais antigo, por mês; nada depois de hoje nem antes do início", () => {
    const meses = montarDiario(fontes({ registros: [registro("2026-12-10", 5), registro("2026-12-09", 5)] }), d("2026-12-09"), d("2026-12-31"))
    expect(meses.map((m) => m.chave)).toEqual(["2026-12"])
    expect(linhas(meses[0]).map((l) => (l.tipo === "dia" ? l.data : l.tipo))).toEqual(["2026-12-11", "2026-12-10", "2026-12-09"])
  })

  it("dia com Registro: % de refeições, refeições N de M, treino e anel", () => {
    const meses = montarDiario(
      fontes({ registros: [registro("2026-12-08", 4, { treino_realizado: true }), registro("2026-12-06", 5)] }),
      d("2026-12-06"),
      d("2026-12-08"),
    )
    expect(dia(meses, "2026-12-08")).toMatchObject({
      temRegistro: true, aderenciaPct: 80, refeicoesSeguidas: 4, refeicoesPrevistas: 5, treino: "Treino · Peito feito",
      numeroEra: 2, hoje: false, pesoKg: null,
    })
    expect(dia(meses, "2026-12-08")?.anel).toMatchObject({ refeicoes: 0.8, treino: true, agua: 0.8 })
    // Domingo: sem Sessão de treino, sem arco de treino.
    expect(dia(meses, "2026-12-06")).toMatchObject({ treino: "Descanso", aderenciaPct: 100 })
    expect(dia(meses, "2026-12-06")?.anel.treino).toBeNull()
  })

  it("hoje: sempre aparece, com o treino pendente e o horário da Rotina", () => {
    const meses = montarDiario(
      fontes({ registros: [registro("2026-12-11", 3)], rotina: { treinos: [{ dia_da_semana: "Sexta", horario: "18:30", duracao_min: 60 }] } }),
      HOJE,
      HOJE,
    )
    expect(dia(meses, "2026-12-11")).toMatchObject({ hoje: true, aderenciaPct: 60, treino: "Treino · Peito às 18:30" })
    // Hoje sem Registro também aparece (não é "sem registro" agrupável).
    const semRegistro = montarDiario(fontes(), HOJE, HOJE)
    expect(dia(semRegistro, "2026-12-11")).toMatchObject({ hoje: true, temRegistro: false, aderenciaPct: null, treino: "Treino · Peito" })
  })

  it("treino passado não feito; grupo desconhecido cai para 'Treino feito'", () => {
    const qua = montarDiario(fontes({ registros: [registro("2026-12-08", 5)] }), d("2026-12-08"), d("2026-12-08"))
    expect(dia(qua, "2026-12-08")?.treino).toBe("Treino · Peito não feito")
    const semBanco = montarDiario(
      fontes({ exercicios: new Map(), registros: [registro("2026-12-08", 5, { treino_realizado: true })] }),
      d("2026-12-08"),
      d("2026-12-08"),
    )
    expect(dia(semBanco, "2026-12-08")?.treino).toBe("Treino feito")
  })

  it("atividade livre, JJ de Registro antigo e peso entram como informação", () => {
    const meses = montarDiario(
      fontes({
        registros: [registro("2026-10-13", 4, { jj_realizado: true }), registro("2026-12-08", 4)],
        atividades: [atividade("2026-12-08", "20:00", 60)],
        pesos: [peso("2026-12-08", 78.4)],
      }),
      d("2026-10-13"),
      d("2026-12-08"),
    )
    const seg = dia(meses, "2026-12-08")!
    expect(seg.atividades).toHaveLength(1)
    expect(seg.atividades[0]).toMatchObject({ tipo: "livre" })
    expect(seg.pesoKg).toBe(78.4)
    // A atividade e o peso não mudam a % do dia.
    expect(seg.aderenciaPct).toBe(80)
    expect(dia(meses, "2026-10-13")?.atividades).toEqual([{ tipo: "jj-anterior", data: "2026-10-13" }])
  })

  it("dias sem Registro: um por linha; três ou mais seguidos viram uma linha só", () => {
    expect(AGRUPAR_SEM_REGISTRO).toBe(3)
    // 1–11 dez: Registro em 10 e 6; 7–9 sem (3 dias, agrupa); 1–5 sem (5, agrupa).
    const meses = montarDiario(fontes({ registros: [registro("2026-12-10", 5), registro("2026-12-06", 5)] }), d("2026-12-01"), HOJE)
    const l = linhas(meses[0])
    expect(l.map((x) => (x.tipo === "dia" ? x.data : `${x.de}..${x.ate}`))).toEqual([
      "2026-12-11", "2026-12-10", "2026-12-07..2026-12-09", "2026-12-06", "2026-12-01..2026-12-05",
    ])
    expect((l[2] as DiasSemRegistro).dias).toBe(3)
    // Dois seguidos não agrupam.
    const dois = montarDiario(fontes({ registros: [registro("2026-12-10", 5), registro("2026-12-07", 5)] }), d("2026-12-07"), d("2026-12-10"))
    expect(linhas(dois[0]).map((x) => x.tipo)).toEqual(["dia", "dia", "dia", "dia"])
    expect(dia(dois, "2026-12-09")).toMatchObject({ temRegistro: false, aderenciaPct: null })
  })

  it("dia sem Registro mas com peso ou atividade não é agrupado", () => {
    const meses = montarDiario(fontes({ pesos: [peso("2026-12-08", 78.4)] }), d("2026-12-05"), d("2026-12-10"))
    const l = linhas(meses[0])
    // 10 e 9 (dois, um por linha), 8 (peso), 7–5 (três, agrupa).
    expect(l.map((x) => x.tipo)).toEqual(["dia", "dia", "dia", "sem-registro"])
    expect(dia(meses, "2026-12-08")).toMatchObject({ temRegistro: false, pesoKg: 78.4 })
  })

  it("troca de era: separador antes da era mais antiga, com o fim exibido; o primeiro dia marca o início", () => {
    const meses = montarDiario(fontes({ registros: [registro("2026-11-03", 5), registro("2026-11-02", 5)] }), d("2026-11-02"), d("2026-11-03"))
    expect(meses[0].blocos.map((b) => b.tipo)).toEqual(["linhas", "era", "linhas"])
    const sep = meses[0].blocos[1] as SeparadorDeEra
    expect(sep).toEqual({ tipo: "era", numero: 1, objetivo: "Bulk", inicio: "2026-07-06", fim: "2026-11-02" })
    expect(dia(meses, "2026-11-03")).toMatchObject({ numeroEra: 2, inicioDeEra: true })
    expect(dia(meses, "2026-11-02")).toMatchObject({ numeroEra: 1, inicioDeEra: false })
  })

  it("separador entre meses fica no mês da era mais antiga", () => {
    const planos = [plano("a", "2026-07-06", "2026-11-01"), plano("b", "2026-11-01", null, "Cutting")]
    const meses = montarDiario(
      fontes({ planos, registros: [registro("2026-11-01", 5, { plano_id: "b" as PlanoId }), registro("2026-10-31", 5, { plano_id: "a" as PlanoId })] }),
      d("2026-10-31"),
      d("2026-11-01"),
    )
    expect(meses.map((m) => [m.chave, m.blocos.map((b) => b.tipo)])).toEqual([
      ["2026-11", ["linhas"]],
      ["2026-10", ["era", "linhas"]],
    ])
  })

  it("sequência sem Registro não atravessa a troca de mês", () => {
    const meses = montarDiario(fontes({ registros: [registro("2026-12-03", 5), registro("2026-11-28", 5)] }), d("2026-11-28"), d("2026-12-03"))
    expect(linhas(meses[0]).map((x) => x.tipo)).toEqual(["dia", "dia", "dia"])
    expect(linhas(meses[1]).map((x) => x.tipo)).toEqual(["dia", "dia", "dia"])
  })

  it("intervalo vazio ou no futuro", () => {
    expect(montarDiario(fontes(), d("2026-12-12"), d("2026-12-31"))).toEqual([])
  })
})

describe("textoDoTreino", () => {
  it("descanso quando o dia da semana não tem Sessão", () => {
    expect(textoDoTreino(d("2026-12-06"), ERA2, null, fontes())).toBe("Descanso")
  })

  // Sexta 11/12 é hoje; quinta 10/12 é passado. Uma sessão por grupo pedido.
  const ex = (id: string, grupo: string) =>
    ({ id, nome: id, grupos_musculares: [grupo], series: 3, repeticao: { tipo: "Fixo", valor: 10 } }) as unknown as Exercicio
  const BANCO = new Map<string, Exercicio>(
    [ex("agach", "Quadriceps"), ex("stiff", "Isquiotibiais"), ex("pant", "Panturrilha"), ex("abd", "Abdomen"), ex("remada", "Costas"), ex("rosca", "Biceps")].map(
      (e) => [e.id, e],
    ),
  )
  const comSessao = (ids: string[]) =>
    ({
      ...ERA2,
      sessoes_treino: [
        {
          id: "s-qui",
          dia_da_semana: "Quinta",
          slots: ids.map((id, i) => ({ id: `sl-${i}`, ordem: i + 1, opcoes: [{ id: `o-${i}`, exercicio_id: id as ExercicioId }] })),
          tem_jj: false,
        },
      ],
    }) as Plano
  const feito = (data: string) => registro(data, 5, { treino_realizado: true })

  it("um e dois grupos aparecem inteiros", () => {
    expect(textoDoTreino(d("2026-12-10"), comSessao(["agach"]), feito("2026-12-10"), fontes({ exercicios: BANCO }))).toBe(
      "Treino · Quadríceps feito",
    )
    expect(textoDoTreino(d("2026-12-10"), comSessao(["remada", "rosca"]), feito("2026-12-10"), fontes({ exercicios: BANCO }))).toBe(
      "Treino · Costas e bíceps feito",
    )
  })

  it("três ou mais: dois grupos e +N; o texto completo lista todos", () => {
    const plano = comSessao(["agach", "stiff", "pant", "abd", "remada"])
    const f = fontes({ exercicios: BANCO })
    expect(textoDoTreino(d("2026-12-10"), plano, feito("2026-12-10"), f)).toBe("Treino · Quadríceps, isquiotibiais +3 feito")
    expect(textoDoTreino(d("2026-12-10"), plano, null, f)).toBe("Treino · Quadríceps, isquiotibiais +3 não feito")
    expect(textoDoTreino(d("2026-12-10"), plano, feito("2026-12-10"), f, { completo: true })).toBe(
      "Treino · Quadríceps, isquiotibiais, panturrilha, abdômen e costas feito",
    )
    expect(textoDoTreino(d("2026-12-10"), comSessao(["agach", "stiff", "pant"]), feito("2026-12-10"), f)).toBe(
      "Treino · Quadríceps, isquiotibiais +1 feito",
    )
  })

  it("sessão sem grupo conhecido (exercício fora do banco) cai em 'Treino feito'", () => {
    expect(textoDoTreino(d("2026-12-10"), comSessao(["sumiu"]), feito("2026-12-10"), fontes({ exercicios: BANCO }))).toBe("Treino feito")
    expect(textoDoTreino(d("2026-12-10"), comSessao(["sumiu"]), feito("2026-12-10"), fontes({ exercicios: BANCO }), { completo: true })).toBe(
      "Treino feito",
    )
  })

  it("sessão vazia: 'Sem exercícios', e o treino não entra nas metas do dia", () => {
    const vazio = comSessao([])
    expect(textoDoTreino(d("2026-12-10"), vazio, null, fontes())).toBe("Sem exercícios")
    expect(textoDoTreino(d("2026-12-10"), vazio, feito("2026-12-10"), fontes())).toBe("Sem exercícios")
    const [mes] = montarDiario(fontes({ planos: [vazio], registros: [{ ...registro("2026-12-10", 5), plano_id: vazio.id }] }), d("2026-12-10"), d("2026-12-10"))
    const linha = dia([mes], "2026-12-10")!
    expect(linha.treino).toBe("Sem exercícios")
    expect(descreverMetas(linha)).toMatch(/, sem exercícios, água/)
  })

  it("a linha do dia leva os dois textos", () => {
    const plano = comSessao(["agach", "stiff", "pant"])
    const [mes] = montarDiario(
      fontes({ planos: [plano], exercicios: BANCO, registros: [{ ...feito("2026-12-10"), plano_id: plano.id }] }),
      d("2026-12-10"),
      d("2026-12-10"),
    )
    const linha = mes.blocos[0].tipo === "linhas" ? mes.blocos[0].linhas[0] : null
    expect(linha).toMatchObject({ treino: "Treino · Quadríceps, isquiotibiais +1 feito", treinoCompleto: "Treino · Quadríceps, isquiotibiais e panturrilha feito" })
  })
})

describe("resumirMesDoDiario", () => {
  it("dias registrados, aderência média e diferença para o mês anterior, treinos, atividades e peso", () => {
    const registros = [
      registro("2026-12-10", 5),
      registro("2026-12-08", 4, { treino_realizado: true }),
      registro("2026-11-20", 4),
    ]
    const r = resumirMesDoDiario(
      "2026-12",
      fontes({
        registros,
        atividades: [atividade("2026-12-08"), atividade("2026-11-01")],
        pesos: [peso("2026-12-02", 79), peso("2026-12-09", 78.4), peso("2026-11-15", 80)],
      }),
    )
    expect(r).toMatchObject({ diasRegistrados: 2, aderenciaPct: 90, deltaPts: 10, atividades: 1, variacaoPesoKg: -0.6 })
    // 1–11 dez, treino Seg/Ter/Qui/Sex: 1, 3, 4, 7, 8, 10 e 11 (hoje).
    expect(r.treinosFeitos).toBe(1)
    expect(r.treinosPlanejados).toBe(7)
  })

  it("menos de duas pesagens: sem variação; mês anterior sem dado: sem diferença", () => {
    const r = resumirMesDoDiario("2026-12", fontes({ registros: [registro("2026-12-10", 5)], pesos: [peso("2026-12-09", 78.4)] }))
    expect(r).toMatchObject({ variacaoPesoKg: null, deltaPts: null, aderenciaPct: 100 })
  })
})

describe("textos", () => {
  it("títulos, meses e período da era", () => {
    expect(tituloDoDia(d("2026-12-09"))).toBe("Qua 9 dez")
    expect(tituloDoDia(d("2026-12-11"))).toBe("Sex 11 dez")
    expect(tituloDoIntervalo(d("2026-10-14"), d("2026-10-20"))).toBe("14–20 out")
    expect(mesAbreviado("2026-12")).toBe("dez 2026")
    expect(mesPorExtenso("2026-12")).toBe("Dezembro 2026")
    expect(periodoDaEra(d("2026-07-06"), d("2026-11-02"), HOJE)).toBe("6 jul – 2 nov")
    expect(periodoDaEra(d("2026-11-03"), null, HOJE)).toBe("desde 3 nov")
    expect(periodoDaEra(d("2025-11-03"), d("2026-01-10"), HOJE)).toBe("3 nov 2025 – 10 jan")
  })

  it("nome acessível do anel do dia", () => {
    const meses = montarDiario(
      fontes({
        registros: [registro("2026-12-08", 5, { treino_realizado: true }), registro("2026-12-06", 4), registro("2026-12-11", 3)],
        rotina: undefined,
      }),
      d("2026-12-06"),
      HOJE,
    )
    expect(descreverDia(dia(meses, "2026-12-08")!)).toBe("Dia 8: refeições 5 de 5, treino feito, água 80%")
    expect(descreverDia(dia(meses, "2026-12-06")!)).toBe("Dia 6: refeições 4 de 5, descanso, água 80%")
    expect(descreverDia(dia(meses, "2026-12-11")!)).toBe("Dia 11, hoje: refeições 3 de 5, treino pendente, água 80%")
    expect(descreverDia(dia(meses, "2026-12-10")!)).toBe("Dia 10: sem registro")
    expect(descreverSemRegistro({ tipo: "sem-registro", de: d("2026-10-14"), ate: d("2026-10-20"), dias: 7 })).toBe(
      "De 14 a 20 de out: sem registros",
    )
  })

  it("texto da atividade", () => {
    expect(textoDaAtividade({ tipo: "livre", atividade: atividade("2026-12-11", "20:00", 90) })).toBe("Jiu-jítsu · 20:00 · 90 min")
    expect(textoDaAtividade({ tipo: "jj-anterior", data: d("2026-10-13") })).toBe("Jiu-jítsu · registro anterior")
  })
})

describe("lerEstadoDoDiario", () => {
  it("mês e foco válidos; o resto é ignorado", () => {
    expect(lerEstadoDoDiario({ origem: "/perfil", mesAte: "2026-10", foco: "2026-10-13" })).toEqual({ mesAte: "2026-10", foco: "2026-10-13" })
    expect(lerEstadoDoDiario({ mesAte: "2026-13", foco: "13/10/2026" })).toEqual({ mesAte: undefined, foco: undefined })
    expect(lerEstadoDoDiario({ foco: '"]<x>' })).toEqual({ mesAte: undefined, foco: undefined })
    expect(lerEstadoDoDiario(null)).toEqual({})
    expect(lerEstadoDoDiario("x")).toEqual({})
  })
})
