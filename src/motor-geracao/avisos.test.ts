import { describe, it, expect } from "vitest"
import { gerarPlano, gerarPlanoComAvisos } from "./index"
import type { EntradaCalculo } from "./index"
import type { RotinaInformada } from "@/banco-opcoes"

// Atletas fictícios.
const ATLETA: EntradaCalculo = {
  peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Manutencao",
}
const META_ALTA: EntradaCalculo = { ...ATLETA, peso_kg: 105, altura_cm: 185, idade: 20, fator_atividade: "ExtremamenteAtivo", objetivo: "Bulk" }
const META_BAIXA: EntradaCalculo = { ...ATLETA, peso_kg: 55, altura_cm: 160, idade: 55, sexo: "F", fator_atividade: "Sedentario", objetivo: "Cutting" }

const ROTINA: RotinaInformada = {
  dias_treino: [], refeicoes_por_dia: 4, acordar: "07:00", dormir: "23:00",
}

const avisos = (atleta: EntradaCalculo, troca: Partial<RotinaInformada>) =>
  gerarPlanoComAvisos({ ...atleta, rotina: { ...ROTINA, ...troca } }).avisos

describe("avisos da geração (ADR-0029)", () => {
  it("sem rotina, ou quando está tudo certo, não há avisos", () => {
    expect(gerarPlanoComAvisos(META_ALTA).avisos).toEqual([])
    expect(avisos(ATLETA, {})).toEqual([])
    expect(avisos(ATLETA, { restricoes: [], suplementos: { whey: false, creatina: false } })).toEqual([])
  })

  it("o Plano é o mesmo de gerarPlano e não guarda nada dos avisos", () => {
    const entrada = { ...META_ALTA, rotina: { ...ROTINA, restricoes: ["carne", "ovo", "lactose"] as const } }
    const { plano, avisos: lista } = gerarPlanoComAvisos(entrada)
    expect(lista.length).toBeGreaterThan(1)
    expect(plano).toEqual(gerarPlano(entrada))
    expect(Object.keys(plano).sort()).toEqual(Object.keys(gerarPlano(ATLETA)).sort())
    for (const { texto } of lista) expect(JSON.stringify(plano)).not.toContain(texto)
  })

  it("com restrição, sempre diz que o filtro não é garantia", () => {
    const [aviso] = avisos(ATLETA, { restricoes: ["gluten"] })
    expect(aviso.tipo).toBe("restricoes-ativas")
    expect(aviso.texto).toMatch(/não é garantia.*rótulos.*alergia, consulte um profissional/)
    expect(aviso.texto).not.toContain("Refeição Livre")
    expect(avisos(ATLETA, { restricoes: ["gluten"], refeicoes_livres: [{ dia: "Sabado" }] })[0].texto).toContain("Refeição Livre não passa")
  })

  it("restrição que deixa uma Refeição sem Opção", () => {
    const aviso = avisos(ATLETA, { refeicoes_por_dia: 5, restricoes: ["carne", "ovo", "lactose", "oleaginosas"] })
      .find(a => a.tipo === "refeicao-sem-opcao")
    expect(aviso).toMatchObject({ refeicoes: ["Ceia"] })
    expect(aviso!.texto).toBe(
      "Ainda não temos opção para Ceia com o que você pediu para evitar. O cardápio ficou sem essa refeição (todos os dias).",
    )
  })

  it("vegetariano abaixo de 95% da meta de proteína; a mesma falta sem a restrição não avisa", () => {
    const cutting = { ...META_ALTA, objetivo: "Cutting" as const }
    const aviso = avisos(cutting, { restricoes: ["carne"] }).find(a => a.tipo === "proteina-vegetariano")
    expect(aviso!.texto).toMatch(/fica até \d+ g abaixo da sua meta de proteína, que é de 231 g \(todos os dias\)/)
    expect(avisos(cutting, {}).map(a => a.tipo)).not.toContain("proteina-vegetariano")
  })

  it("meta que não cabe, para baixo e para cima, com a dica no sentido certo", () => {
    const [abaixo] = avisos(META_ALTA, { refeicoes_por_dia: 3 })
    expect(abaixo).toMatchObject({ tipo: "meta-nao-cabe", sentido: "abaixo" })
    expect(abaixo.texto).toMatch(/não cabe em 3 refeições: .* kcal abaixo dela \(todos os dias\)\. Aumentar/)

    const acima = avisos(META_BAIXA, { refeicoes_por_dia: 6 }).find(a => a.tipo === "meta-nao-cabe")!
    expect(acima).toMatchObject({ tipo: "meta-nao-cabe", sentido: "acima" })
    expect(acima.texto).toMatch(/não cabe em 6 refeições: .* kcal acima dela .* Diminuir/)
  })

  it("só os dias fora da meta são citados, e o da Refeição Livre não conta", () => {
    const [aviso] = avisos(META_ALTA, { refeicoes_por_dia: 3, refeicoes_livres: [{ dia: "Sabado" }] })
    expect(aviso).toMatchObject({ dias: ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Domingo"] })
    expect(aviso.texto).toContain("(segunda, terça, quarta, quinta, sexta e domingo)")
  })
})

describe("suplementos na geração", () => {
  it("sem creatina, o item sai do checklist do Plano; metas e treino não mudam", () => {
    const com = gerarPlano({ ...ATLETA, rotina: ROTINA })
    const sem = gerarPlano({ ...ATLETA, rotina: { ...ROTINA, suplementos: { whey: true, creatina: false } } })
    expect(com.checklist_template.map(i => i.id)).toContain("suplementacao")
    expect(sem).toEqual({ ...com, checklist_template: com.checklist_template.filter(i => i.id !== "suplementacao") })
  })
})
