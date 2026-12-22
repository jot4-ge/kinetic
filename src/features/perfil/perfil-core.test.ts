import { describe, it, expect } from "vitest"
import {
  OBJETIVO_LABEL,
  diasDeTreinoDoPlano,
  diasDeUso,
  diasEntre,
  formatarDataSemAnoAtual,
  formatarDesde,
  formatarDias,
  iniciais,
  inicioDaJornada,
  resumoDaRotina,
} from "./perfil-core"
import type { DiaDaSemana, ISODate, RotinaDeTreino } from "@/types"

describe("diasEntre", () => {
  it("mesma data → 0 dias", () => {
    expect(diasEntre("2026-07-06" as ISODate, "2026-07-06" as ISODate)).toBe(0)
  })

  it("conta dias corridos dentro do mesmo mês", () => {
    expect(diasEntre("2026-07-06" as ISODate, "2026-07-30" as ISODate)).toBe(24)
  })

  it("atravessa virada de mês corretamente", () => {
    expect(diasEntre("2026-07-25" as ISODate, "2026-08-03" as ISODate)).toBe(9)
  })

  it("atravessa fevereiro bissexto", () => {
    // 2028 é bissexto: fev tem 29 dias.
    expect(diasEntre("2028-02-01" as ISODate, "2028-03-01" as ISODate)).toBe(29)
  })
})

describe("formatarDesde", () => {
  it("plural padrão", () => {
    expect(formatarDesde("2026-07-06" as ISODate, "2026-07-30" as ISODate))
      .toBe("desde 6 jul 2026 · 24 dias")
  })

  it("singular para exatamente 1 dia", () => {
    expect(formatarDesde("2026-07-29" as ISODate, "2026-07-30" as ISODate))
      .toBe("desde 29 jul 2026 · 1 dia")
  })

  it("0 dias (plano criado hoje) não vira singular", () => {
    expect(formatarDesde("2026-07-30" as ISODate, "2026-07-30" as ISODate))
      .toBe("desde 30 jul 2026 · 0 dias")
  })
})

describe("OBJETIVO_LABEL", () => {
  it("cobre os quatro objetivos com rótulo em português correto", () => {
    expect(OBJETIVO_LABEL.Cutting).toBe("Cutting")
    expect(OBJETIVO_LABEL.Manutencao).toBe("Manutenção")
    expect(OBJETIVO_LABEL.Bulk).toBe("Bulk")
    expect(OBJETIVO_LABEL.Recomposicao).toBe("Recomposição")
  })
})

const d = (s: string) => s as ISODate

describe("diasDeUso", () => {
  it("conta o dia inicial e o de hoje (referência do design)", () => {
    expect(diasDeUso(d("2026-07-06"), d("2026-12-11"))).toBe(159)
    expect(diasDeUso(d("2026-11-03"), d("2026-12-11"))).toBe(39)
  })

  it("primeiro dia é 1; relógio antes do início não fica negativo", () => {
    expect(diasDeUso(d("2026-07-06"), d("2026-07-06"))).toBe(1)
    expect(diasDeUso(d("2026-07-06"), d("2026-07-01"))).toBe(0)
  })

  it("formatarDias: singular só para 1", () => {
    expect(formatarDias(1)).toBe("1 dia")
    expect(formatarDias(0)).toBe("0 dias")
    expect(formatarDias(159)).toBe("159 dias")
  })
})

describe("formatarDataSemAnoAtual", () => {
  it("omite o ano corrente e mantém os outros", () => {
    expect(formatarDataSemAnoAtual(d("2026-11-03"), d("2026-12-11"))).toBe("3 nov")
    expect(formatarDataSemAnoAtual(d("2025-11-03"), d("2026-01-11"))).toBe("3 nov 2025")
  })
})

describe("inicioDaJornada", () => {
  it("é a vigência do Plano mais antigo, em qualquer ordem", () => {
    const planos = [
      { vigencia: { inicio: d("2026-11-03") } },
      { vigencia: { inicio: d("2026-07-06") } },
      { vigencia: { inicio: d("2026-09-01") } },
    ]
    expect(inicioDaJornada(planos)).toBe("2026-07-06")
  })

  it("sem Plano, null", () => {
    expect(inicioDaJornada([])).toBeNull()
  })
})

describe("iniciais", () => {
  it("um nome: uma letra", () => {
    expect(iniciais("Atleta")).toBe("A")
  })

  it("vários nomes: primeiro e último", () => {
    expect(iniciais("Maria Clara Souza")).toBe("MS")
  })

  it("ignora de, da, do, das, dos e e", () => {
    expect(iniciais("João da Silva")).toBe("JS")
    expect(iniciais("Ana dos Santos e Melo")).toBe("AM")
    expect(iniciais("Pedro de")).toBe("P")
  })

  it("preserva acentos e põe em maiúscula", () => {
    expect(iniciais("átila ícaro")).toBe("ÁÍ")
    expect(iniciais("Élio Úrsula")).toBe("ÉÚ")
  })

  it("espaços extras não contam; vazio ou só espaços é null", () => {
    expect(iniciais("  Lia   Brito  ")).toBe("LB")
    expect(iniciais("")).toBeNull()
    expect(iniciais("   ")).toBeNull()
    expect(iniciais("de da")).toBeNull()
  })
})

describe("diasDeTreinoDoPlano", () => {
  it("dias únicos, na ordem domingo → sábado", () => {
    const sessoes = [{ dia_da_semana: "Quinta" }, { dia_da_semana: "Segunda" }, { dia_da_semana: "Terca" }] as const
    expect(diasDeTreinoDoPlano(sessoes)).toEqual(["Segunda", "Terca", "Quinta"])
  })
})

describe("resumoDaRotina", () => {
  const dias: DiaDaSemana[] = ["Segunda", "Terca", "Quinta"]
  const rotina = (...t: [DiaDaSemana, string, number][]): RotinaDeTreino => ({
    treinos: t.map(([dia_da_semana, horario, duracao_min]) => ({ dia_da_semana, horario, duracao_min })),
  })

  it("mesmo horário e duração: uma linha, com a duração no fim (referência)", () => {
    const r = rotina(["Segunda", "18:30", 60], ["Terca", "18:30", 60], ["Quinta", "18:30", 60])
    expect(resumoDaRotina(dias, r)).toEqual(["Seg · Ter · Qui · 18:30 · 60 min"])
  })

  it("horários diferentes, duração igual: uma linha por horário, duração uma vez", () => {
    const r = rotina(["Segunda", "18:30", 60], ["Terca", "18:30", 60], ["Quinta", "18:30", 60], ["Sabado", "10:00", 60])
    expect(resumoDaRotina([...dias, "Sabado"], r)).toEqual(["Seg · Ter · Qui · 18:30", "Sáb · 10:00 · 60 min"])
  })

  it("duração variando: cada grupo leva a sua", () => {
    const r = rotina(["Segunda", "18:30", 55], ["Terca", "18:30", 60], ["Quinta", "18:30", 55])
    expect(resumoDaRotina(dias, r)).toEqual(["Seg · Qui · 18:30 · 55 min", "Ter · 18:30 · 60 min"])
  })

  it("dias da Rotina que não são de treino no Plano ficam de fora", () => {
    const r = rotina(["Segunda", "18:30", 60], ["Terca", "18:30", 60], ["Quinta", "18:30", 60], ["Domingo", "08:00", 90])
    expect(resumoDaRotina(dias, r)).toEqual(["Seg · Ter · Qui · 18:30 · 60 min"])
  })

  it("sem Rotina: sem horário definido", () => {
    expect(resumoDaRotina(dias, undefined)).toEqual(["Sem horário definido"])
    expect(resumoDaRotina(dias, { treinos: [] })).toEqual(["Sem horário definido"])
  })

  it("parte dos dias sem horário: linha própria no fim", () => {
    const r = rotina(["Segunda", "18:30", 60])
    expect(resumoDaRotina(dias, r)).toEqual(["Seg · 18:30 · 60 min", "Ter · Qui · sem horário definido"])
  })

  it("Plano sem dias de treino: nada a resumir", () => {
    expect(resumoDaRotina([], rotina(["Segunda", "18:30", 60]))).toEqual([])
  })
})
