// Propriedades da divisão com tempo, experiência, local e idade (ADR-0030): a grade
// inteira, 127 combinações de dias × 4 tempos × 3 níveis × menor ou adulto, por local.

import { describe, it, expect } from "vitest"
import { avisosDoTreino } from "./avisos"
import { criarDivisao, exerciciosDisponiveis, exerciciosEsperados, EXERCICIOS_POR_TEMPO } from "./criar-divisao"
import {
  BANCO_EXERCICIOS, CLASSIFICACAO_EXERCICIOS, LOCAIS_DE_TREINO, NIVEIS_DE_EXPERIENCIA, TEMPOS_DE_TREINO, VAGAS_DA_SESSAO,
} from "@/banco-opcoes"
import type { IdDeSessao, LocalDeTreino, NivelDeExperiencia, TempoDeTreino } from "@/banco-opcoes"
import { sessaoTreinoSchema } from "@/types"
import type { DiaDaSemana, GrupoMuscular, SessaoTreino } from "@/types"

const SEMANA: readonly DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]
const COMBINACOES = Array.from({ length: 127 }, (_, i) => SEMANA.filter((_, d) => ((i + 1) >> d) & 1))
const GRANDES: readonly GrupoMuscular[] = ["Peito", "Costas", "Ombros", "Quadriceps", "Isquiotibiais"]
const EXERCICIOS = new Map(BANCO_EXERCICIOS.map(e => [e.id as string, e]))

const idsDe = (s: SessaoTreino) => s.slots.flatMap(slot => slot.opcoes.map(o => o.exercicio_id as string))
const gruposDe = (s: SessaoTreino) => new Set(idsDe(s).map(id => EXERCICIOS.get(id)!.grupos_musculares[0]))
const chaveDe = (s: SessaoTreino) => idsDe(s).sort().join()

const gradeDe = (local: LocalDeTreino) =>
  TEMPOS_DE_TREINO.flatMap(tempo_min => NIVEIS_DE_EXPERIENCIA.flatMap(experiencia => [false, true].flatMap(menor =>
    COMBINACOES.map(dias => {
      const treino = { tempo_min, experiencia, local }
      const sessoes = criarDivisao(dias, { treino, menor })
      const avisos = avisosDoTreino({ rotina: { treino }, menor, sessoes })
      return { nome: `${dias} ${tempo_min} ${experiencia} ${menor ? "menor" : "adulto"}`, dias, treino, menor, sessoes, avisos }
    }))))

describe.each(LOCAIS_DE_TREINO)("divisão na grade inteira — %s", local => {
  const grade = gradeDe(local)
  // Os casos que quebram a regra, pelo nome. Um expect por regra: a grade é grande.
  const quebram = (vale: (caso: (typeof grade)[number]) => boolean) => grade.filter(c => !vale(c)).map(c => c.nome)

  it("todo dia pedido tem exatamente uma sessão, e ela cabe no schema", () => {
    expect(grade).toHaveLength(127 * 4 * 3 * 2)
    expect(quebram(({ dias, sessoes }) =>
      sessoes.map(s => s.dia_da_semana).join() === dias.join() &&
      sessoes.every(s => sessaoTreinoSchema.safeParse(s).success))).toEqual([])
  })

  it("o limite do tempo é respeitado, sem exercício repetido na sessão", () => {
    expect(quebram(({ treino, sessoes }) => sessoes.every(s =>
      s.slots.length <= EXERCICIOS_POR_TEMPO[treino.tempo_min] && new Set(idsDe(s)).size === s.slots.length))).toEqual([])
  })

  it("nenhum grupo principal em dois dias seguidos, inclusive domingo e segunda", () => {
    expect(quebram(({ dias, sessoes }) => dias.length === 1 || sessoes.every(s => {
      const amanha = SEMANA[(SEMANA.indexOf(s.dia_da_semana) + 1) % 7]
      const seguinte = sessoes.find(x => x.dia_da_semana === amanha)
      const doDia = gruposDe(s)
      return !seguinte || ![...gruposDe(seguinte)].some(g => doDia.has(g))
    }))).toEqual([])
  })

  // Em casa o Banco não tem exercício que baste: aí a repetição não é acidente. A
  // sessão já usa tudo o que há para os grupos dela, e há aviso de poucas opções.
  it("sessões iguais na semana só quando não há outro exercício, e nunca na academia", () => {
    expect(quebram(({ treino, menor, sessoes, avisos }) => {
      const iguais = sessoes.filter(s => sessoes.some(x => x !== s && chaveDe(x) === chaveDe(s)))
      if (iguais.length === 0) return true
      const disponiveis = exerciciosDisponiveis({ treino, menor })
      return local !== "academia" && avisos.some(a => a.tipo === "treino-poucas-opcoes") && iguais.every(s => {
        const [grupos, ids] = [gruposDe(s), idsDe(s)]
        const vagas = VAGAS_DA_SESSAO[s.id.split("-").slice(2).join("-") as IdDeSessao]
        return disponiveis.every(e => !grupos.has(e.grupos_musculares[0]) || ids.includes(e.id) ||
          vagas.filter(v => v === CLASSIFICACAO_EXERCICIOS[e.id].padrao).length <=
            ids.filter(id => CLASSIFICACAO_EXERCICIOS[id].padrao === CLASSIFICACAO_EXERCICIOS[e.id].padrao).length)
      })
    })).toEqual([])
  })

  it("local e nível nunca são relaxados; menor não recebe avançado nem até a falha", () => {
    // O que cada um aceita, por extenso, para não repetir a conta do Motor.
    const locais: Record<LocalDeTreino, readonly LocalDeTreino[]> = {
      "academia": ["academia", "casa-halteres", "casa-sem-equipamento"],
      "casa-halteres": ["casa-halteres", "casa-sem-equipamento"],
      "casa-sem-equipamento": ["casa-sem-equipamento"],
    }
    const niveis: Record<NivelDeExperiencia, readonly NivelDeExperiencia[]> = {
      iniciante: ["iniciante"],
      intermediario: ["iniciante", "intermediario"],
      avancado: ["iniciante", "intermediario", "avancado"],
    }
    expect(quebram(({ treino, menor, sessoes }) => sessoes.flatMap(idsDe).every(id => {
      const c = CLASSIFICACAO_EXERCICIOS[id]
      return locais[local].includes(c.local) && niveis[treino.experiencia].includes(c.nivel) &&
        !(menor && (c.nivel === "avancado" || EXERCICIOS.get(id)!.repeticao.tipo === "Falha"))
    }))).toEqual([])
  })

  it("grupo grande ausente na semana sempre tem aviso, e o aviso só cita grupo ausente", () => {
    expect(quebram(({ sessoes, avisos }) => {
      const naSemana = new Set(sessoes.flatMap(s => [...gruposDe(s)]))
      const citados = avisos.flatMap(a => a.tipo === "treino-grupo-ausente" || a.tipo === "treino-poucas-opcoes" ? a.grupos : [])
      return [...citados].sort().join() === GRANDES.filter(g => !naSemana.has(g)).sort().join()
    })).toEqual([])
  })

  it("sessão menor do que o tempo permite sempre tem aviso, com o dia; as outras não", () => {
    expect(quebram(({ treino, sessoes, avisos }) => {
      const curtas = sessoes.filter(s => s.slots.length < exerciciosEsperados(s, treino.tempo_min)).map(s => s.dia_da_semana)
      return avisos.flatMap(a => a.tipo === "treino-poucas-opcoes" ? a.dias : []).join() === curtas.join()
    })).toEqual([])
  })

  it("mais tempo nunca deixa um treino com menos exercícios", () => {
    const total = new Map(grade.map(c => [c.nome, c.sessoes.map(s => s.slots.length)]))
    expect(quebram(({ nome, treino, sessoes }) => {
      const maior = TEMPOS_DE_TREINO[TEMPOS_DE_TREINO.indexOf(treino.tempo_min) + 1]
      const depois = total.get(nome.replace(` ${treino.tempo_min} `, ` ${maior} `))
      return !depois || sessoes.every((s, i) => depois[i] >= s.slots.length)
    })).toEqual([])
  })

  it("o ajuste por idade só é avisado ao menor que pediu avançado", () => {
    expect(quebram(({ treino, menor, avisos }) =>
      avisos.some(a => a.tipo === "treino-ajustado-idade") === (menor && treino.experiencia === "avancado"))).toEqual([])
  })
})

describe("academia: quando o tempo permite, a semana é completa", () => {
  const grade = gradeDe("academia")
  const faltam = (tempo: TempoDeTreino) =>
    grade.filter(g => g.treino.tempo_min === tempo && g.avisos.some(a => a.tipo === "treino-grupo-ausente"))

  it("com 60 ou 75 min, nenhum grupo grande falta; com 30 ou 45, só em quem treina 1 dia", () => {
    expect([...faltam(60), ...faltam(75)]).toEqual([])
    for (const tempo of [30, 45] as const) {
      expect(faltam(tempo)).toHaveLength(7 * 3 * 2)
      expect(faltam(tempo).every(g => g.dias.length === 1)).toBe(true)
    }
  })

  it("nenhum treino fica menor do que o tempo permite, em nenhum nível", () => {
    expect(grade.filter(g => g.avisos.some(a => a.tipo === "treino-poucas-opcoes")).map(g => g.nome)).toEqual([])
  })

  it("exercício de perna repetido na semana: nenhum do intermediário em diante; do iniciante, só o stiff", () => {
    for (const { nome, treino, sessoes } of grade) {
      const pernas = sessoes.filter(s => s.id.includes("-inferior-")).flatMap(idsDe)
        .filter(id => CLASSIFICACAO_EXERCICIOS[id].padrao !== "abdomen")
      const repetidos = [...new Set(pernas.filter((id, i) => pernas.indexOf(id) !== i))]
      const doisDiasDePerna = sessoes.filter(s => s.id.includes("-inferior-")).length === 2
      expect(repetidos, nome).toEqual(treino.experiencia === "iniciante" && doisDiasDePerna ? ["stiff-halteres"] : [])
    }
  })

  it("em 75 min, nenhum grupo falta na semana, fora a panturrilha de quem treina 1 dia", () => {
    const TODOS: readonly GrupoMuscular[] = [...GRANDES, "Biceps", "Triceps", "Panturrilha", "Abdomen"]
    for (const { nome, dias, treino, sessoes } of grade.filter(g => g.treino.tempo_min === 75)) {
      const naSemana = new Set(sessoes.flatMap(s => [...gruposDe(s)]))
      expect(TODOS.filter(g => !naSemana.has(g)), `${nome} ${treino.local}`).toEqual(dias.length === 1 ? ["Panturrilha"] : [])
    }
  })

  it("a panturrilha com carga máxima só chega ao adulto do nível avançado", () => {
    const comCarga = grade.filter(g => g.sessoes.flatMap(idsDe).includes("panturrilha-em-pe"))
    expect(comCarga.length).toBeGreaterThan(0)
    expect(comCarga.filter(g => g.menor || g.treino.experiencia !== "avancado").map(g => g.nome)).toEqual([])
  })

  it("o iniciante tem composto para ombros e posterior de coxa", () => {
    const [seg, ter] = criarDivisao(["Segunda", "Terca"], {
      treino: { tempo_min: 30, experiencia: "iniciante", local: "academia" }, menor: false,
    })
    expect(idsDe(seg)).toEqual(["supino-inclinado-pesado", "remada-unilateral", "desenvolvimento-halteres"])
    expect(idsDe(ter)).toEqual(["leg-press-45", "stiff-halteres", "cadeira-extensora"])
  })
})

describe("casa com halteres (PR 4d)", () => {
  const grade = gradeDe("casa-halteres")

  it("todo grupo tem exercício; com 60 ou 75 min, nenhum grupo grande falta na semana", () => {
    expect(grade.filter(g => g.avisos.some(a => a.tipo === "treino-poucas-opcoes" && a.grupos.length > 0))).toEqual([])
    expect(grade.filter(g => g.treino.tempo_min >= 60 && g.avisos.some(a => a.tipo === "treino-grupo-ausente"))).toEqual([])
  })

  it("só ficam menores os treinos de puxar em 75 min e o de abdômen do iniciante em sete dias", () => {
    const curtas = grade.flatMap(({ treino, sessoes }) => sessoes
      .filter(s => s.slots.length < exerciciosEsperados(s, treino.tempo_min))
      .map(s => `${s.id.split("-")[2]} ${treino.tempo_min} ${treino.experiencia} ${s.slots.length}`))
    expect([...new Set(curtas)].sort()).toEqual([
      "abdomen 45 iniciante 3", "abdomen 60 iniciante 3", "abdomen 75 iniciante 3",
      "puxar 75 avancado 7", "puxar 75 iniciante 6", "puxar 75 intermediario 7",
    ])
  })

  it("sem puxada vertical em casa, a vaga aceita o isolado de costas", () => {
    const [seg] = criarDivisao(["Segunda", "Terca", "Quinta", "Sexta"], {
      treino: { tempo_min: 45, experiencia: "iniciante", local: "casa-halteres" }, menor: false,
    })
    expect(idsDe(seg)).toEqual(["supino-inclinado-pesado", "remada-unilateral", "desenvolvimento-halteres", "pullover-chao"])
  })
})
