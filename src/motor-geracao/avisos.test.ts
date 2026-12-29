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

  it("treino nos sete dias avisa que não há descanso; com seis, não", () => {
    const SEMANA = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"] as const
    expect(avisos(ATLETA, { dias_treino: SEMANA })).toEqual([{
      tipo: "treino-sem-descanso",
      texto: "Você escolheu treinar todos os dias: a semana fica sem dia de descanso, e um dos treinos é mais " +
        "curto, só de abdômen. Se preferir um dia livre, escolha menos dias.",
    }])
    expect(avisos(ATLETA, { dias_treino: SEMANA.slice(1) })).toEqual([])
  })

  describe("divisão de treino (ADR-0030)", () => {
    const academia = { experiencia: "intermediario", local: "academia" } as const
    const textos = (treino: RotinaInformada["treino"], dias_treino: RotinaInformada["dias_treino"], idade = 28) =>
      avisos({ ...ATLETA, idade }, { dias_treino, treino }).map(a => a.texto)

    it("não coube no tempo", () => {
      expect(textos({ ...academia, tempo_min: 45 }, ["Segunda"])).toEqual([
        "Com 1 treino de cerca de 45 min por semana, não coube exercício para ombros. Mais tempo ou mais um dia abre espaço.",
      ])
      expect(textos({ ...academia, tempo_min: 30 }, ["Segunda"])[0]).toContain("para ombros e isquiotibiais.")
      expect(textos({ ...academia, tempo_min: 45 }, ["Segunda", "Quarta"])).toEqual([])
    })

    it("poucos exercícios: os dias menores e os grupos sem exercício; o dia vazio continua no Plano", () => {
      const treino = { tempo_min: 60, experiencia: "intermediario", local: "casa-sem-equipamento" } as const
      const dias = ["Segunda", "Terca", "Quarta"] as const
      expect(textos(treino, dias)).toEqual([
        "Ainda temos poucos exercícios para o local e a experiência que você escolheu. Ficaram menores os treinos de " +
        "segunda (1 exercício), terça (nenhum exercício) e quarta (2 exercícios). " +
        "Falta exercício para costas, ombros, quadríceps e isquiotibiais.",
      ])
      const { sessoes_treino } = gerarPlano({ ...ATLETA, rotina: { ...ROTINA, dias_treino: dias, treino } })
      expect(sessoes_treino.map(s => s.slots.length)).toEqual([1, 0, 2])
      expect(textos({ tempo_min: 75, experiencia: "iniciante", local: "academia" }, ["Segunda", "Terca"])).toEqual([
        "Ainda temos poucos exercícios para o local e a experiência que você escolheu. Ficou menor o treino de terça (6 exercícios).",
      ])
    })

    it("menor de 18 que pede avançado; aos 18, não", () => {
      const treino = { ...academia, tempo_min: 60, experiencia: "avancado" } as const
      const dias = ["Segunda", "Quarta", "Sexta"] as const
      expect(textos(treino, dias, 17)).toEqual([
        "Para menores de 18 anos, o app usa só exercícios dos níveis iniciante e intermediário. " +
        "Para outro treino, procure um profissional de educação física.",
      ])
      expect(textos(treino, dias, 18)).toEqual([])
    })

    it("sete dias com pouco tempo: o de abdômen não é mais curto que os outros", () => {
      const SETE = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"] as const
      expect(textos({ ...academia, tempo_min: 45 }, SETE)[0]).toContain("e um dos treinos é só de abdômen.")
      expect(textos({ ...academia, tempo_min: 60 }, SETE)[0]).toContain("e um dos treinos é mais curto, só de abdômen.")
    })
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

  it("só os dias fora da meta são citados, e o da Refeição Livre vai em aviso próprio", () => {
    const [aviso, livre] = avisos(META_ALTA, { refeicoes_por_dia: 3, refeicoes_livres: [{ dia: "Sabado" }] })
    expect(aviso).toMatchObject({ dias: ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Domingo"] })
    expect(aviso.texto).toContain("(segunda, terça, quarta, quinta, sexta e domingo)")
    expect(livre).toMatchObject({ tipo: "meta-nao-cabe", sentido: "abaixo", dias: ["Sabado"], refeicao_livre: true })
    expect(livre.texto).toMatch(/fica cerca de \d+ kcal abaixo dela\. Aumentar o número de refeições pode ajudar\.$/)
  })

  describe("dia da Refeição Livre", () => {
    const CUTTING: EntradaCalculo = { ...ATLETA, peso_kg: 65, altura_cm: 165, sexo: "F", fator_atividade: "LevementeAtivo", objetivo: "Cutting" }

    it("a meta cabe nos outros dias e não nesse: só ele é citado, com a refeição e a estimativa", () => {
      expect(avisos(CUTTING, {})).toEqual([])
      const doSabado = avisos(CUTTING, { refeicoes_livres: [{ dia: "Sabado" }] })
      expect(doSabado.map(a => a.texto)).toEqual([
        "Sua meta de calorias não cabe no sábado com a Refeição Livre no almoço, que o app estima em 900 kcal: " +
        "o cardápio fica cerca de 210 kcal acima dela. Diminuir o número de refeições pode ajudar.",
        "O app estima os valores da Refeição Livre de sábado: a proteína desse dia pode ficar abaixo da sua meta " +
        "(cerca de 118 g de 143 g).",
      ])
      const [daSexta] = avisos(CUTTING, { refeicoes_livres: [{ dia: "Sexta", refeicao: "jantar" }] })
      expect(daSexta.texto).toContain("não cabe na sexta com a Refeição Livre no jantar, que o app estima em 900 kcal")
    })

    it("com 3 refeições, não sugere diminuir", () => {
      const baixa: EntradaCalculo = { ...CUTTING, peso_kg: 55, altura_cm: 160 }
      const [aviso] = avisos(baixa, { refeicoes_por_dia: 3, refeicoes_livres: [{ dia: "Sabado" }] })
      expect(aviso.texto).toMatch(/acima dela\.$/)
    })

    it("quando a meta cabe, não há aviso", () => {
      expect(avisos(ATLETA, { refeicoes_livres: [{ dia: "Sabado" }] })).toEqual([])
      expect(avisos(ATLETA, { refeicoes_livres: [{ dia: "Domingo", refeicao: "jantar" }] })).toEqual([])
    })

    it("proteína: avisa exatamente abaixo de 95% da meta, com a soma do dia, uma vez só", () => {
      const vistos = new Set<boolean>()
      for (const peso_kg of [55, 65, 80, 105]) for (const objetivo of ["Cutting", "Bulk"] as const) {
        const { plano, avisos: lista } = gerarPlanoComAvisos({
          ...ATLETA, peso_kg, objetivo, rotina: { ...ROTINA, refeicoes_livres: [{ dia: "Quarta", refeicao: "jantar" }] },
        })
        const proteina = plano.perfis_refeicao.find(p => p.dias.includes("Quarta"))!.refeicoes
          .reduce((s, r) => s + r.opcoes[0].macros.proteina_g, 0)
        const meta = plano.meta_proteina_diaria_g
        const abaixo = 100 * proteina < 95 * meta
        vistos.add(abaixo)
        const daProteina = lista.filter(a => a.tipo === "proteina-refeicao-livre")
        expect(daProteina).toHaveLength(abaixo ? 1 : 0)
        if (abaixo) {
          expect(daProteina[0]).toMatchObject({ dias: ["Quarta"] })
          expect(daProteina[0].texto).toContain(`Refeição Livre de quarta: `)
          expect(daProteina[0].texto).toContain(`(cerca de ${proteina} g de ${meta} g)`)
        }
      }
      expect(vistos.size).toBe(2)
    })

    it("vegetariano: esse dia sai do aviso da semana e vai no próprio", () => {
      const lista = avisos({ ...META_ALTA, objetivo: "Cutting" }, { restricoes: ["carne"], refeicoes_livres: [{ dia: "Sabado" }] })
      expect(lista.find(a => a.tipo === "proteina-vegetariano"))
        .toMatchObject({ dias: ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Domingo"] })
      expect(lista.find(a => a.tipo === "proteina-refeicao-livre")).toMatchObject({ dias: ["Sabado"] })
    })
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
