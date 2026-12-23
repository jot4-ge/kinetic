import { describe, it, expect } from "vitest"
import {
  montarRefeicoes, arredondarPorcao, escalarOpcao, desvioDoDia,
  PORCAO_MIN, PORCAO_MAX, PASSO_PORCAO, TOLERANCIA_META,
} from "./escala-porcao"
import { gerarPlano } from "./index"
import { REFEICOES_CEDO } from "@/banco-opcoes"
import type { Refeicao, OpcaoDeRefeicao, FatorAtividade, ObjetivoDePlano } from "@/types"
import type { AlvoDoDia } from "./escolha-macros"

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const opcao = (id: string, kcal: number, extra: Partial<OpcaoDeRefeicao> = {}): OpcaoDeRefeicao => ({
  id,
  descricao: `Descrição de ${id}`,
  macros: { kcal, proteina_g: kcal / 10, carboidrato_g: kcal / 10, gordura_g: kcal / 50 },
  ...extra,
})

const refeicao = (id: string, ...opcoes: OpcaoDeRefeicao[]): Refeicao => ({
  id, nome: id, horario: "08:00", opcoes,
})

// Metas de macros zeradas: nenhuma falta, a escolha fica com a kcal e o fator.
const soKcal = (kcal_meta: number): AlvoDoDia => ({
  kcal_meta, objetivo: "Manutencao", macros: { proteina_g: 0, carboidrato_g: 0, gordura_g: 0 },
})

const somaKcal = (refeicoes: readonly Refeicao[]) =>
  refeicoes.reduce((s, r) => s + r.opcoes[0].macros.kcal, 0)

// ─── Constantes ───────────────────────────────────────────────────────────────

describe("parâmetros nomeados (ADR-0011)", () => {
  it("limite [0,7; 1,5], passo 0,05 e tolerância ±3%", () => {
    expect(PORCAO_MIN).toBe(0.7)
    expect(PORCAO_MAX).toBe(1.5)
    expect(PASSO_PORCAO).toBe(0.05)
    expect(TOLERANCIA_META).toBe(0.03)
  })
})

// ─── arredondarPorcao ─────────────────────────────────────────────────────────

describe("arredondarPorcao", () => {
  it("arredonda ao passo de 0,05 com valores exatos", () => {
    expect(arredondarPorcao(1.2)).toBe(1.2)
    expect(arredondarPorcao(1.26)).toBe(1.25)
    expect(arredondarPorcao(1.28)).toBe(1.3)
    expect(arredondarPorcao(0.93)).toBe(0.95)
  })

  it("limita a [0,7; 1,5]", () => {
    expect(arredondarPorcao(0.2)).toBe(0.7)
    expect(arredondarPorcao(-3)).toBe(0.7)
    expect(arredondarPorcao(3.4)).toBe(1.5)
  })
})

// ─── escalarOpcao ─────────────────────────────────────────────────────────────

describe("escalarOpcao", () => {
  it("escala kcal e macros arredondando por Opção; descricao intacta", () => {
    const o = escalarOpcao(
      { id: "x", descricao: "150g frango", macros: { kcal: 520, proteina_g: 55, carboidrato_g: 57, gordura_g: 8 } },
      1.25,
    )
    expect(o.macros).toEqual({ kcal: 650, proteina_g: 69, carboidrato_g: 71, gordura_g: 10 })
    expect(o.porcao).toBe(1.25)
    expect(o.descricao).toBe("150g frango")
  })

  it("Opção não escalável fica intacta, com porcao 1", () => {
    const livre = opcao("livre", 900, { escalavel: false })
    const o = escalarOpcao(livre, 1.4)
    expect(o.macros).toEqual(livre.macros)
    expect(o.porcao).toBe(1)
  })
})

// ─── montarRefeicoes ──────────────────────────────────────────────────────────

describe("montarRefeicoes", () => {
  it("fecha a meta escalando as porções (um fator para o perfil todo)", () => {
    const template = [refeicao("a", opcao("a1", 400)), refeicao("b", opcao("b1", 400)),
                      refeicao("c", opcao("c1", 400)), refeicao("d", opcao("d1", 400))]
    const r = montarRefeicoes(template, soKcal(2000))
    expect(r.every(x => x.opcoes.length === 1 && x.opcoes[0].porcao === 1.25)).toBe(true)
    expect(somaKcal(r)).toBe(2000)
  })

  it("preserva id, nome e horário das refeições", () => {
    const r = montarRefeicoes(REFEICOES_CEDO, soKcal(2508))
    REFEICOES_CEDO.forEach((orig, i) => {
      expect(r[i].id).toBe(orig.id)
      expect(r[i].nome).toBe(orig.nome)
      expect(r[i].horario).toBe(orig.horario)
    })
  })

  it("teto: meta alta demais → fator 1,5 e desvio residual (nada de porção absurda)", () => {
    const template = [refeicao("a", opcao("a1", 400)), refeicao("b", opcao("b1", 400))]
    const r = montarRefeicoes(template, soKcal(5000))
    expect(r.map(x => x.opcoes[0].porcao)).toEqual([1.5, 1.5])
    expect(somaKcal(r)).toBe(1200)
  })

  it("piso: meta baixa demais → fator 0,7", () => {
    const template = [refeicao("a", opcao("a1", 400)), refeicao("b", opcao("b1", 400))]
    const r = montarRefeicoes(template, soKcal(100))
    expect(r.map(x => x.opcoes[0].porcao)).toEqual([0.7, 0.7])
    expect(somaKcal(r)).toBe(560)
  })

  it("escolhe a combinação com menor desvio, não a opção mais próxima de meta ÷ n", () => {
    // meta 1000. Combinações: 300+500 (f 1,25 → 1000), 500+500 (f 1 → 1000),
    // 300+900 (f 0,85 → 1020), 500+900 (f 0,7 → 980). As duas primeiras fecham
    // exato; vence a de fator mais perto de 1 (500+500), que é também o que a
    // seleção por "mais próximo de meta ÷ n" jamais garantiria com outros Bancos.
    const template = [
      refeicao("a", opcao("a-300", 300), opcao("a-500", 500)),
      refeicao("b", opcao("b-500", 500), opcao("b-900", 900)),
    ]
    const r = montarRefeicoes(template, soKcal(1000))
    expect(r.map(x => x.opcoes[0].id)).toEqual(["a-500", "b-500"])
    expect(r[0].opcoes[0].porcao).toBe(1)
    expect(somaKcal(r)).toBe(1000)
  })

  it("empate de desvio → menor |fator − 1|", () => {
    // 1 slot; meta 1000. As duas Opções fecham exato: 1000 (f 1) e 800 (f 1,25).
    const template = [refeicao("a", opcao("a-800", 800), opcao("a-1000", 1000))]
    const r = montarRefeicoes(template, soKcal(1000))
    expect(r[0].opcoes[0].id).toBe("a-1000")
    expect(r[0].opcoes[0].porcao).toBe(1)
  })

  it("empate total → primeira combinação na ordem do Banco", () => {
    const template = [refeicao("a", opcao("primeira", 1000), opcao("segunda", 1000))]
    const r = montarRefeicoes(template, soKcal(1000))
    expect(r[0].opcoes[0].id).toBe("primeira")
  })

  it("é determinístico: mesmos inputs → mesmo output", () => {
    const a = montarRefeicoes(REFEICOES_CEDO, soKcal(3357))
    const b = montarRefeicoes(REFEICOES_CEDO, soKcal(3357))
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  describe("Opção não escalável (Refeição Livre)", () => {
    const livre = opcao("livre", 900, { escalavel: false })

    it("o fator é calculado só sobre a parte escalável: f = (meta − fixas) ÷ escaláveis", () => {
      const template = [
        refeicao("almoco", livre),
        refeicao("b", opcao("b1", 500)),
        refeicao("c", opcao("c1", 500)),
      ]
      // (2150 − 900) ÷ 1000 = 1,25
      const r = montarRefeicoes(template, soKcal(2150))
      expect(r[0].opcoes[0].macros).toEqual(livre.macros)
      expect(r[0].opcoes[0].porcao).toBe(1)
      expect(r[1].opcoes[0].porcao).toBe(1.25)
      expect(r[2].opcoes[0].porcao).toBe(1.25)
      expect(somaKcal(r)).toBe(2150)
    })

    it("nunca escala a Refeição Livre, mesmo no teto", () => {
      const template = [refeicao("almoco", livre), refeicao("b", opcao("b1", 200))]
      const r = montarRefeicoes(template, soKcal(9000))
      expect(r[0].opcoes[0].macros.kcal).toBe(900)
      expect(r[1].opcoes[0].porcao).toBe(1.5)
    })

    it("a Livre só entra se a combinação fechar melhor com ela", () => {
      const template = [
        refeicao("almoco", opcao("normal", 500), livre),
        refeicao("b", opcao("b1", 500)),
      ]
      // meta 1000: normal+b1 fecha em 1000 (f 1); livre+b1 tem (1000−900)÷500 = 0,2,
      // que o piso leva a 0,7 → 900+350 = 1250 (muito acima da meta).
      const r = montarRefeicoes(template, soKcal(1000))
      expect(r[0].opcoes[0].id).toBe("normal")
    })

    it("meta baixa com a Livre escolhida: a parte escalável vai ao piso, a Livre não muda", () => {
      const template = [refeicao("almoco", livre), refeicao("b", opcao("b1", 500))]
      const r = montarRefeicoes(template, soKcal(800))
      expect(r[0].opcoes[0].macros.kcal).toBe(900)
      expect(r[1].opcoes[0].porcao).toBe(0.7)
    })
  })
})

// ─── desvioDoDia ──────────────────────────────────────────────────────────────

describe("desvioDoDia", () => {
  const dia = (...kcalEPorcao: [number, number | undefined][]): Refeicao[] =>
    kcalEPorcao.map(([k, p], i) => refeicao(`r${i}`, opcao(`o${i}`, k, p === undefined ? {} : { porcao: p })))

  it("dentro da tolerância não é desvio", () => {
    const d = desvioDoDia(dia([990, 1.1]), 1000)
    expect(d.desvio_kcal).toBe(-10)
    expect(d.fora_da_tolerancia).toBe(false)
    expect(d.no_limite).toBe(false)
    expect(d.plano_antigo).toBe(false)
  })

  it("fora da tolerância e no limite de porção", () => {
    const d = desvioDoDia(dia([1500, 1.5]), 2000)
    expect(d.desvio_kcal).toBe(-500)
    expect(d.desvio_pct).toBeCloseTo(-0.25)
    expect(d.fora_da_tolerancia).toBe(true)
    expect(d.no_limite).toBe(true)
    expect(d.limite).toBe(1.5)
  })

  it("Plano antigo (sem porcao): desvio calculado, mas nunca 'no limite'", () => {
    const d = desvioDoDia(dia([1500, undefined]), 2000)
    expect(d.fora_da_tolerancia).toBe(true)
    expect(d.no_limite).toBe(false)
    expect(d.limite).toBeNull()
    expect(d.plano_antigo).toBe(true)
  })

  it("Plano novo (com porcao) nunca é 'antigo'; mistura com ao menos uma porcao também não", () => {
    expect(desvioDoDia(dia([1500, 1.5]), 2000).plano_antigo).toBe(false)
    expect(desvioDoDia(dia([1000, undefined], [500, 1]), 2000).plano_antigo).toBe(false)
  })

  it("a Refeição Livre (porcao 1, não escalável) não conta como limite", () => {
    const r = [refeicao("l", opcao("livre", 900, { escalavel: false, porcao: 1 }))]
    expect(desvioDoDia(r, 3000).no_limite).toBe(false)
  })
})

// ─── Propriedade sobre uma grade de perfis fictícios ──────────────────────────

describe("propriedades do Motor sobre uma grade de perfis fictícios", () => {
  const pesos = [50, 80, 130]
  const alturas = [150, 190]
  const idades = [18, 50, 70]
  const sexos = ["M", "F"] as const
  const fatores: FatorAtividade[] = ["Sedentario", "MuitoAtivo"]
  const objetivos: ObjetivoDePlano[] = ["Cutting", "Manutencao", "Bulk", "Recomposicao"]

  const entradas = pesos.flatMap(peso_kg => alturas.flatMap(altura_cm => idades.flatMap(idade =>
    sexos.flatMap(sexo => fatores.flatMap(fator_atividade => objetivos.map(objetivo =>
      ({ peso_kg, altura_cm, idade, sexo, fator_atividade, objetivo })))))))

  it("a grade tem casos suficientes", () => {
    expect(entradas.length).toBe(288)
  })

  it("porcao em [0,7; 1,5] e múltipla de 0,05 em toda Opção", () => {
    for (const e of entradas) {
      for (const perfil of gerarPlano(e).perfis_refeicao) {
        for (const r of perfil.refeicoes) {
          const p = r.opcoes[0].porcao!
          expect(p).toBeGreaterThanOrEqual(0.7)
          expect(p).toBeLessThanOrEqual(1.5)
          expect(Math.round(p * 20) / 20).toBe(p)
        }
      }
    }
  })

  it("com folga de escala, a soma do perfil fecha a meta dentro de ±3%", () => {
    let comFolga = 0
    for (const e of entradas) {
      const plano = gerarPlano(e)
      for (const perfil of plano.perfis_refeicao) {
        const d = desvioDoDia(perfil.refeicoes, plano.meta_calorica_diaria)
        if (d.no_limite) continue
        comFolga++
        expect(
          d.fora_da_tolerancia,
          `${JSON.stringify(e)} ${perfil.dias[0]}: soma ${d.soma_kcal} vs meta ${plano.meta_calorica_diaria}`,
        ).toBe(false)
      }
    }
    // a propriedade não pode ser vacuamente verdadeira
    expect(comFolga).toBeGreaterThan(entradas.length)
  })

  it("sem folga (limite), a soma nunca passa para o lado errado: bate no teto ou no piso", () => {
    for (const e of entradas) {
      const plano = gerarPlano(e)
      for (const perfil of plano.perfis_refeicao) {
        const d = desvioDoDia(perfil.refeicoes, plano.meta_calorica_diaria)
        if (!d.no_limite || !d.fora_da_tolerancia) continue
        // limite 1,5 ⇒ ficou abaixo da meta; limite 0,7 ⇒ ficou acima
        expect(d.limite === 1.5 ? d.desvio_kcal < 0 : d.desvio_kcal > 0).toBe(true)
      }
    }
  })

  it("a Refeição Livre nunca é escalada, qualquer que seja a meta", () => {
    for (const e of entradas) {
      for (const perfil of gerarPlano(e).perfis_refeicao) {
        for (const r of perfil.refeicoes) {
          const o = r.opcoes[0]
          if (o.id !== "refeicao-livre") continue
          expect(o.porcao).toBe(1)
          expect(o.macros.kcal).toBe(900)
        }
      }
    }
  })

  it("é determinístico: mesma entrada → mesmo Plano", () => {
    for (const e of entradas.filter((_, i) => i % 7 === 0)) {
      expect(JSON.stringify(gerarPlano(e))).toBe(JSON.stringify(gerarPlano(e)))
    }
  })

  it("harness de Bulk (76 kg, meta 3357): o perfil CEDO fecha a meta", () => {
    const plano = gerarPlano({
      peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "MuitoAtivo", objetivo: "Bulk",
    })
    const cedo = plano.perfis_refeicao.find(p => p.dias.includes("Segunda"))!
    const d = desvioDoDia(cedo.refeicoes, plano.meta_calorica_diaria)
    expect(d.fora_da_tolerancia).toBe(false)
    expect(Math.abs(d.desvio_kcal)).toBeLessThan(50)
  })
})
