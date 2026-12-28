import { describe, it, expect } from "vitest"
import { BANCO_REFEICOES, MOLDES_PADRAO, resolverMoldes } from "@/banco-opcoes"
import type { EntradaDoBanco, Molde } from "@/banco-opcoes"
import { opcaoDeRefeicaoSchema } from "@/types"

const idDe = (o: Molde["slots"][number]["opcoes"][number]) => (typeof o === "string" ? o : o.id)
const entradaDe = (id: string) => BANCO_REFEICOES.find(e => e.opcao.id === id)

describe("BANCO_REFEICOES", () => {
  it("cada Opção aparece uma vez só", () => {
    const ids = BANCO_REFEICOES.map(e => e.opcao.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("toda Opção passa no schema, com kcal = 4P + 4C + 9G", () => {
    for (const { opcao } of BANCO_REFEICOES) {
      expect(opcaoDeRefeicaoSchema.safeParse(opcao).success, opcao.id).toBe(true)
      const { kcal, proteina_g, carboidrato_g, gordura_g } = opcao.macros
      expect(kcal, opcao.id).toBe(4 * proteina_g + 4 * carboidrato_g + 9 * gordura_g)
    }
  })

  it("não traz texto da rotina original: ele fica nos Moldes", () => {
    for (const { opcao } of BANCO_REFEICOES) {
      expect(opcao.descricao, opcao.id).not.toMatch(/JJ|17h|treino/i)
    }
  })

  it("Refeição Livre e Jantar + Ceia só entram citadas por um Molde", () => {
    const semTipo = BANCO_REFEICOES.filter(e => e.tipos.length === 0).map(e => e.opcao.id)
    expect(semTipo).toEqual(["refeicao-livre", "jantar-ceia-padrao"])
  })
})

describe("MOLDES_PADRAO", () => {
  it("cobrem os sete dias, cada um uma vez", () => {
    const dias = MOLDES_PADRAO.flatMap(m => m.dias)
    expect(dias).toHaveLength(7)
    expect(new Set(dias).size).toBe(7)
  })

  it("toda Opção citada serve ao tipo do slot, ou é das que só entram citadas", () => {
    for (const molde of MOLDES_PADRAO) for (const slot of molde.slots) for (const o of slot.opcoes) {
      const tipos = entradaDe(idDe(o))!.tipos
      expect(tipos.length === 0 || tipos.includes(slot.tipo), `${molde.id}/${slot.id}/${idDe(o)}`).toBe(true)
    }
  })

  // As marcadas so_com_restricao ficam fora da rotina padrão, para ela não mudar (ADR-0029).
  it("toda Opção do Banco é usada por algum Molde, menos as que só entram com restrição", () => {
    const citadas = new Set(MOLDES_PADRAO.flatMap(m => m.slots.flatMap(s => s.opcoes.map(idDe))))
    expect(BANCO_REFEICOES.filter(e => !citadas.has(e.opcao.id))).toEqual(BANCO_REFEICOES.filter(e => e.so_com_restricao))
    expect(BANCO_REFEICOES.filter(e => e.so_com_restricao).map(e => e.opcao.id)).toEqual([
      "banana-pasta-amendoim", "cuscuz-ovos", "tapioca-frango", "arroz-feijao-queijo",
      "omelete-claras-queijo", "arroz-feijao-lentilha",
    ])
  })

  it("ids de slot são únicos no Molde, e o mesmo id tem o mesmo nome em todos", () => {
    const nomes = new Map<string, string>()
    for (const molde of MOLDES_PADRAO) {
      const ids = molde.slots.map(s => s.id)
      expect(new Set(ids).size, molde.id).toBe(ids.length)
      for (const s of molde.slots) {
        expect(nomes.get(s.id) ?? s.nome, s.id).toBe(s.nome)
        nomes.set(s.id, s.nome)
      }
    }
  })
})

describe("resolverMoldes", () => {
  const macros = { kcal: 100, proteina_g: 25, carboidrato_g: 0, gordura_g: 0 }
  const banco: EntradaDoBanco[] = [
    { tipos: ["cafe"], opcao: { id: "a", descricao: "A", macros, restricoes: [] } },
    { tipos: ["cafe"], opcao: { id: "b", descricao: "B", macros, restricoes: ["ovo"] } },
  ]
  const molde = (opcoes: Molde["slots"][number]["opcoes"]): Molde => ({
    id: "M", dias: ["Segunda"], slots: [{ id: "s", tipo: "cafe", nome: "Café", horario: "08:00", opcoes }],
  })

  it("mantém a ordem das Opções do slot e só os campos do domínio", () => {
    expect(resolverMoldes([molde(["b", "a"])], banco)).toEqual([{
      dias: ["Segunda"],
      refeicoes: [{ id: "s", nome: "Café", horario: "08:00", opcoes: [banco[1].opcao, banco[0].opcao] }],
    }])
  })

  it("troca só a descrição, sem alterar o Banco", () => {
    const [perfil] = resolverMoldes([molde([{ id: "b", descricao: "B do slot" }])], banco)
    expect(perfil.refeicoes[0].opcoes[0]).toEqual({ ...banco[1].opcao, descricao: "B do slot" })
    expect(banco[1].opcao.descricao).toBe("B")
  })

  it("Opção que não existe no Banco é erro, com o lugar da citação", () => {
    expect(() => resolverMoldes([molde(["x"])], banco)).toThrow('Opção "x" (M/s)')
  })
})
