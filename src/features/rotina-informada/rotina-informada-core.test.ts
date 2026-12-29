import { describe, it, expect } from "vitest"
import { compararRotinas } from "@/dominio/rotina-informada"
import { rotinaDesejadaSchema } from "@/types"
import type { RotinaDesejada, Usuario } from "@/types"
import { formDaRotina, gravarRotinaDesejada, listar, resumirRotina, rotinaDoForm } from "./rotina-informada-core"

const MINIMA: RotinaDesejada = { dias_treino: ["Sexta", "Segunda"], refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00" }
const CHEIA: RotinaDesejada = {
  ...MINIMA,
  horarios: { almoco: "13:00" },
  refeicoes_livres: [{ dia: "Sabado", refeicao: "jantar" }],
  restricoes: ["ovo", "lactose"],
  suplementos: { whey: false, creatina: true },
  treino: { tempo_min: 45, experiencia: "iniciante", local: "casa-halteres" },
}
const linha = (r: RotinaDesejada, rotulo: string) => resumirRotina(r).find((l) => l.rotulo === rotulo)?.valor

describe("resumirRotina", () => {
  it("a rotina cheia, na ordem da semana", () => {
    expect(resumirRotina(CHEIA)).toEqual([
      { rotulo: "Treino", valor: "Seg · Sex" },
      { rotulo: "Tempo", valor: "45 min" },
      { rotulo: "Experiência", valor: "Iniciante" },
      { rotulo: "Local", valor: "Casa com halteres" },
      { rotulo: "Refeições", valor: "4 por dia" },
      { rotulo: "Refeição Livre", valor: "Sábado, no jantar" },
      { rotulo: "Acordar e dormir", valor: "07:00 às 23:00" },
      { rotulo: "Evitar", valor: "Lactose e ovo" },
      { rotulo: "Suplementos", valor: "Creatina" },
    ])
  })

  it("o que não foi informado aparece como o Motor o trata", () => {
    expect(linha(MINIMA, "Tempo")).toBe("60 min")
    expect(linha(MINIMA, "Local")).toBe("Academia")
    expect(linha(MINIMA, "Refeição Livre")).toBe("Nenhuma")
    expect(linha(MINIMA, "Evitar")).toBe("Nada")
    expect(linha(MINIMA, "Suplementos")).toBe("Whey e creatina")
    expect(linha({ ...MINIMA, dias_treino: [] }, "Treino")).toBe("Nenhum dia")
  })
})

describe("formulário", () => {
  it.each([["mínima", MINIMA], ["cheia", CHEIA]])("abrir e salvar a %s sem mexer não muda nada", (_, rotina) => {
    const lida = rotinaDoForm(formDaRotina(rotina), rotina)
    if (!lida.ok) throw new Error("recusou")
    expect(compararRotinas(lida.rotina, rotina)).toEqual([])
    expect(rotinaDesejadaSchema.parse(lida.rotina)).toEqual(lida.rotina)
    // O que o formulário não edita continua lá.
    expect(lida.rotina.horarios).toEqual(rotina.horarios)
  })

  it("os horários: vazio e menos de 12 horas acordado", () => {
    const form = formDaRotina(MINIMA)
    expect(rotinaDoForm({ ...form, acordar: "" }, MINIMA)).toEqual({ ok: false, erros: { acordar: "Informe a hora." } })
    expect(rotinaDoForm({ ...form, acordar: "11:30" }, MINIMA)).toEqual({
      ok: false, erros: { dormir: "Deixe ao menos 12 horas entre acordar e dormir." },
    })
    expect(rotinaDoForm({ ...form, acordar: "11:00" }, MINIMA).ok).toBe(true)
    // Dormir depois da meia-noite.
    expect(rotinaDoForm({ ...form, acordar: "10:00", dormir: "01:00" }, MINIMA).ok).toBe(true)
  })
})

it("gravar muda só a rotina desejada do Usuário", async () => {
  const usuario = { id: "usuario-local", nome: "Atleta", rotina_treino: { treinos: [] } } as unknown as Usuario
  const salvos: Usuario[] = []
  await gravarRotinaDesejada({ salvar: async (u) => { salvos.push(u) } }, usuario, CHEIA)
  expect(salvos).toEqual([{ ...usuario, rotina_informada: CHEIA }])
})

it("listar", () => {
  expect([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(listar)).toEqual(["", "a", "a e b", "a, b e c"])
})
