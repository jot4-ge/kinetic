import { describe, it, expect } from "vitest"
import { BANCO_REFEICOES, MOLDES_PADRAO, criarMolde, resolverMoldes } from "@/banco-opcoes"
import type { Molde, RefeicoesPorDia, RotinaInformada } from "@/banco-opcoes"
import type { DiaDaSemana } from "@/types"

const SEMANA: DiaDaSemana[] = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]

// Atleta fictício.
const ROTINA: RotinaInformada = {
  dias_treino: ["Segunda", "Quarta", "Sexta"],
  refeicoes_por_dia: 5,
  acordar: "07:00",
  dormir: "23:00",
  horario_treino: { Segunda: "18:00", Quarta: "18:00", Sexta: "18:00" },
}

const doDia = (moldes: readonly Molde[], dia: DiaDaSemana) => moldes.find(m => m.dias.includes(dia))!
const agenda = (rotina: RotinaInformada, dia: DiaDaSemana) =>
  doDia(criarMolde(rotina), dia).slots.map(s => `${s.id} ${s.horario}`)

describe("criarMolde sem rotina", () => {
  it("devolve os Moldes padrão, o mesmo objeto", () => {
    expect(criarMolde()).toBe(MOLDES_PADRAO)
    expect(criarMolde(undefined)).toBe(MOLDES_PADRAO)
  })

  // O preset não é alcançável por uma rotina: nem repetindo os dias do padrão.
  it("com rotina, nunca sai o preset nem os textos dele", () => {
    const moldes = criarMolde({ ...ROTINA, dias_treino: ["Segunda", "Terca", "Quarta", "Quinta", "Sabado"] })
    expect(moldes).not.toEqual(MOLDES_PADRAO)
    for (const m of moldes) for (const s of m.slots) for (const o of s.opcoes) {
      expect(typeof o).toBe("string")
      expect(o).not.toBe("jantar-ceia-padrao")
      expect(o).not.toBe("refeicao-livre")
    }
  })
})

describe("criarMolde com rotina — slots e horários", () => {
  it("dia sem treino, 5 refeições", () => {
    expect(agenda(ROTINA, "Terca")).toEqual([
      "cafe-da-manha 07:30", "almoco 12:30", "lanche 16:15", "jantar 20:00", "ceia 22:00",
    ])
  })

  it("dia de treino: o lanche vira pré-treino, uma hora antes", () => {
    expect(agenda(ROTINA, "Segunda")).toEqual([
      "cafe-da-manha 07:30", "almoco 12:30", "pre-treino 17:00", "jantar 20:00", "ceia 22:00",
    ])
  })

  it.each([
    [3, ["cafe-da-manha", "almoco", "jantar"]],
    [4, ["cafe-da-manha", "almoco", "lanche", "jantar"]],
    [5, ["cafe-da-manha", "almoco", "lanche", "jantar", "ceia"]],
    [6, ["cafe-da-manha", "lanche-manha", "almoco", "lanche", "jantar", "ceia"]],
  ] as const)("%i refeições", (n, ids) => {
    const [semTreino] = criarMolde({ ...ROTINA, refeicoes_por_dia: n, dias_treino: [] })
    expect(semTreino.slots.map(s => s.id)).toEqual(ids)
  })

  it("com 3 refeições não há pré-treino: os 7 dias formam um Molde", () => {
    const moldes = criarMolde({ ...ROTINA, refeicoes_por_dia: 3 })
    expect(moldes).toHaveLength(1)
    expect(moldes[0].slots.map(s => s.id)).toEqual(["cafe-da-manha", "almoco", "jantar"])
  })

  it("com 6, treino de manhã troca o lanche da manhã; o da tarde fica", () => {
    const rotina = { ...ROTINA, refeicoes_por_dia: 6 as const, horario_treino: { Segunda: "11:00" } }
    expect(agenda(rotina, "Segunda").map(s => s.split(" ")[0])).toEqual([
      "cafe-da-manha", "pre-treino", "almoco", "lanche", "jantar", "ceia",
    ])
  })

  it.each([
    ["logo ao acordar", "08:00"],
    ["no horário do almoço", "13:30"],
  ])("treino %s: a refeição faz o papel e não há slot de pré-treino", (_, horario) => {
    const rotina = { ...ROTINA, horario_treino: { Segunda: horario } }
    expect(agenda(rotina, "Segunda")).toEqual(agenda(rotina, "Terca"))
  })

  it.each([4, 5, 6] as const)("treino 30 min depois de acordar, %i refeições: sem pré-treino, o lanche fica", n => {
    const rotina: RotinaInformada = {
      ...ROTINA, refeicoes_por_dia: n, acordar: "05:30", dormir: "22:00", horario_treino: { Segunda: "06:00" },
    }
    expect(agenda(rotina, "Segunda")[0]).toBe("cafe-da-manha 06:00")
    expect(agenda(rotina, "Segunda")).toEqual(agenda(rotina, "Terca"))
    expect(agenda(rotina, "Segunda").some(s => s.startsWith("lanche "))).toBe(true)
  })

  it("sem horário de treino, o pré-treino fica onde estaria o lanche", () => {
    expect(agenda({ ...ROTINA, horario_treino: undefined }, "Segunda")[2]).toBe("pre-treino 16:15")
  })

  it("dormir depois da meia-noite", () => {
    const rotina = { ...ROTINA, acordar: "11:00", dormir: "03:00", dias_treino: [] }
    expect(agenda(rotina, "Segunda")).toEqual([
      "cafe-da-manha 11:30", "almoco 14:30", "lanche 19:15", "jantar 00:00", "ceia 02:00",
    ])
  })

  it("horário editado vale e reordena os slots", () => {
    const rotina = { ...ROTINA, horarios: { lanche: "11:00" } }
    expect(agenda(rotina, "Terca").slice(0, 3)).toEqual(["cafe-da-manha 07:30", "lanche 11:00", "almoco 12:30"])
  })
})

describe("criarMolde com rotina — Refeição Livre", () => {
  it("desligada por padrão", () => {
    const citadas = criarMolde(ROTINA).flatMap(m => m.slots.flatMap(s => s.opcoes))
    expect(citadas).not.toContain("refeicao-livre")
  })

  it("lista vazia é o mesmo que desligada", () => {
    expect(criarMolde({ ...ROTINA, refeicoes_livres: [] })).toEqual(criarMolde(ROTINA))
  })

  it("sem dizer a refeição, é o almoço", () => {
    expect(criarMolde({ ...ROTINA, refeicoes_livres: [{ dia: "Sabado" }] }))
      .toEqual(criarMolde({ ...ROTINA, refeicoes_livres: [{ dia: "Sabado", refeicao: "almoco" }] }))
  })

  it.each(["almoco", "jantar"] as const)("ligada no %s: única Opção desse slot, em qualquer dia, e nada mais muda", refeicao => {
    for (const n of [3, 6] as const) for (const dia of SEMANA) {
      const base = { ...ROTINA, refeicoes_por_dia: n }
      const moldes = criarMolde({ ...base, refeicoes_livres: [{ dia, refeicao }] })
      expect(doDia(moldes, dia).dias).toEqual([dia])
      for (const d of SEMANA) {
        expect(doDia(moldes, d).slots).toEqual(doDia(criarMolde(base), d).slots.map(s =>
          d === dia && s.id === refeicao ? { ...s, opcoes: ["refeicao-livre"] } : s))
      }
    }
  })
})

describe("criarMolde com rotina — invariantes", () => {
  const rotinas: RotinaInformada[] = ([3, 4, 5, 6] as RefeicoesPorDia[]).flatMap(refeicoes_por_dia =>
    [0, 4, 7, 11, 15, 22].flatMap(h => [12, 16, 19].flatMap(vigilia => {
      const hora = (x: number) => `${String(x % 24).padStart(2, "0")}:00`
      return [2, 6, vigilia - 2].map(t => ({
        dias_treino: ["Segunda", "Sabado"] as DiaDaSemana[],
        refeicoes_por_dia,
        acordar: hora(h),
        dormir: hora(h + vigilia),
        horario_treino: { Segunda: hora(h + t), Sabado: hora(h + t) },
        refeicoes_livres: [{ dia: "Domingo" as const }],
      }))
    })))

  it("cobre a semana uma vez, com N slots em horários crescentes e Opções do tipo", () => {
    for (const rotina of rotinas) {
      const moldes = criarMolde(rotina)
      expect(moldes.flatMap(m => m.dias).sort()).toEqual([...SEMANA].sort())
      const acordar = Number(rotina.acordar.slice(0, 2)) * 60
      for (const molde of moldes) {
        expect(molde.slots).toHaveLength(rotina.refeicoes_por_dia)
        const minutos = molde.slots.map(s => {
          const m = Number(s.horario.slice(0, 2)) * 60 + Number(s.horario.slice(3))
          return m < acordar ? m + 1440 : m
        })
        expect(minutos, JSON.stringify(rotina)).toEqual([...new Set(minutos)].sort((a, b) => a - b))
        expect(new Set(molde.slots.map(s => s.id)).size).toBe(molde.slots.length)
        for (const slot of molde.slots) for (const id of slot.opcoes) {
          const { tipos } = BANCO_REFEICOES.find(e => e.opcao.id === id)!
          expect(tipos.length === 0 || tipos.includes(slot.tipo), `${slot.id}/${String(id)}`).toBe(true)
        }
      }
      expect(() => resolverMoldes(moldes)).not.toThrow()
    }
  })

  // Acordar × treino × refeições, com quem acorda à meia-noite e quem dorme depois dela.
  it("nenhuma refeição antes de acordar nem depois de dormir; sem pré-treino, o dia é igual ao sem treino", () => {
    const hora = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
    const falhas: string[] = []
    for (let acordar = 0; acordar < 1440; acordar += 55) for (const vigilia of [720, 960, 1200]) {
      for (const refeicoes_por_dia of [3, 4, 5, 6] as const) for (let k = 0; k < vigilia; k += k < 120 ? 5 : 35) {
        const rotina: RotinaInformada = {
          dias_treino: ["Segunda"], refeicoes_por_dia, acordar: hora(acordar), dormir: hora(acordar + vigilia),
          horario_treino: { Segunda: hora(acordar + k) },
        }
        const dia = agenda(rotina, "Segunda")
        const dentro = dia.every(s => {
          const [h, m] = s.split(" ")[1].split(":").map(Number)
          return (h * 60 + m - acordar + 1440) % 1440 < vigilia
        })
        const comPre = dia.some(s => s.startsWith("pre-treino"))
        const igual = dia.join() === agenda(rotina, "Terca").join()
        if (!dentro || comPre === igual) falhas.push(`${rotina.acordar} treino ${hora(acordar + k)}: ${dia.join(", ")}`)
      }
    }
    expect(falhas).toEqual([])
  })

  it("leva todas as Opções do tipo, na ordem do Banco, sem teto; as de restrição ficam fora", () => {
    for (const slot of criarMolde(ROTINA)[0].slots) {
      expect(slot.opcoes).toEqual(
        BANCO_REFEICOES.filter(e => e.tipos.includes(slot.tipo) && !e.so_com_restricao).map(e => e.opcao.id),
      )
    }
  })

  // O Motor visita todas as combinações (ADR-0029): o Banco não pode crescer sem isto ser visto.
  it("nenhum Molde passa de 250.000 combinações", () => {
    for (const molde of criarMolde({ ...ROTINA, refeicoes_por_dia: 6 })) {
      expect(molde.slots.reduce((total, s) => total * s.opcoes.length, 1)).toBeLessThanOrEqual(250_000)
    }
  })

  it("é determinística", () => {
    expect(criarMolde(ROTINA)).toEqual(criarMolde(ROTINA))
  })
})

describe("criarMolde com rotina — entrada inválida", () => {
  it.each<[string, Partial<RotinaInformada>, string]>([
    ["refeições fora de 3 a 6", { refeicoes_por_dia: 7 as RefeicoesPorDia }, "de 3 a 6"],
    ["horário mal formado", { acordar: "7h" }, "HH:MM"],
    ["menos de 12 horas acordado", { dormir: "18:00" }, "12 horas"],
    ["duas Refeições Livres", { refeicoes_livres: [{ dia: "Sabado" }, { dia: "Domingo" }] }, "no máximo 1"],
    ["dia da Refeição Livre desconhecido", { refeicoes_livres: [{ dia: "Feriado" as DiaDaSemana }] }, "Feriado"],
    ["Refeição Livre fora do almoço e do jantar", { refeicoes_livres: [{ dia: "Sabado", refeicao: "ceia" as "jantar" }] }, "ceia"],
    ["treino durante o sono", { horario_treino: { Segunda: "03:00" } }, "fora do horário"],
  ])("%s", (_, troca, mensagem) => {
    expect(() => criarMolde({ ...ROTINA, ...troca })).toThrow(mensagem)
  })
})
