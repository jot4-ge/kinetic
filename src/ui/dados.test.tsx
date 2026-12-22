import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import { Anel } from "./Anel/Anel"
import { descricaoDoAnel, segmentosDoAnel } from "./Anel/anel-core"
import { Arco } from "./Arco/Arco"
import { descricaoDoArco, marcasDoArco, progressoDoArco } from "./Arco/arco-core"
import { BarraProgresso } from "./BarraProgresso/BarraProgresso"
import { percentualDaBarra } from "./BarraProgresso/barra-core"
import { Colunas } from "./Colunas/Colunas"
import { alturaDaColuna, posicaoDaMeta } from "./Colunas/colunas-core"
import { Copos } from "./Copos/Copos"
import { arco } from "./geometria"
import { GraficoLinha } from "./GraficoLinha/GraficoLinha"
import { caminhoArea, caminhoLinha, dominioY, escala } from "./GraficoLinha/grafico-core"
import { Marcadores } from "./Marcadores/Marcadores"
import { Medalha } from "./Medalha/Medalha"

const contar = (saida: string, trecho: string) => saida.split(trecho).length - 1

describe("geometria", () => {
  it("desenha um quarto de volta e marca arcos maiores que 180°", () => {
    expect(arco(10, 10, 5, 0, 90)).toBe("M15.0 10.0A5 5 0 0 1 10.0 15.0")
    expect(arco(10, 10, 5, 0, 270)).toContain("A5 5 0 1 1")
  })
})

describe("Anel", () => {
  it("um segmento por meta aplicável; dia de descanso omite o treino", () => {
    const segmentos = segmentosDoAnel({ refeicoes: true, treino: null, agua: false }, 22, 17)
    expect(segmentos.map((s) => s.pilar)).toEqual(["refeicoes", "agua"])
    expect(segmentos[0].preenchimento).toEqual(segmentos[0].trilha)
    expect(segmentos[1].preenchimento).toBeNull()
  })

  it("em andamento preenche só parte do arco", () => {
    const [s] = segmentosDoAnel({ agua: "parcial", treino: false }, 22, 17).reverse()
    expect(s.preenchimento).not.toBeNull()
    expect(s.preenchimento).not.toEqual(s.trilha)
  })

  it("fração: 0 é pendente, 1 é cumprida, o meio preenche proporcionalmente", () => {
    const [zero] = segmentosDoAnel({ refeicoes: 0, agua: true }, 22, 17)
    expect(zero.preenchimento).toBeNull()
    const [um] = segmentosDoAnel({ refeicoes: 1, agua: true }, 22, 17)
    expect(um.preenchimento).toEqual(um.trilha)
    const [acima] = segmentosDoAnel({ refeicoes: 1.4, agua: true }, 22, 17)
    expect(acima.preenchimento).toEqual(acima.trilha)
    const [meio] = segmentosDoAnel({ refeicoes: 0.5, agua: true }, 22, 17)
    const [quase] = segmentosDoAnel({ refeicoes: 0.9, agua: true }, 22, 17)
    expect(meio.preenchimento?.tipo).toBe("arco")
    expect(meio.preenchimento).not.toEqual(quase.preenchimento)
  })

  it("fração numa meta única parte do topo e não fecha o círculo", () => {
    const [s] = segmentosDoAnel({ agua: 0.5 }, 22, 17)
    expect(s.trilha).toEqual({ tipo: "circulo" })
    expect(s.preenchimento).toEqual({ tipo: "arco", d: arco(22, 22, 17, -90, 90) })
  })

  it("fração aparece em percentual no texto alternativo", () => {
    expect(descricaoDoAnel({ refeicoes: 1, treino: true, agua: 0.8 }, { numero: 14 })).toBe(
      "Dia 14. Refeições: 100%, Treino: cumprido, Água: 80%",
    )
  })

  it("meta única usa círculo completo (arco de 360° não desenharia)", () => {
    const [s] = segmentosDoAnel({ refeicoes: true }, 22, 17)
    expect(s.trilha).toEqual({ tipo: "circulo" })
    expect(s.preenchimento).toEqual({ tipo: "circulo" })
    expect(contar(html(<Anel refeicoes />), "<circle")).toBe(2)
  })

  it("aria-label diz o dia, hoje, selecionado e cada meta", () => {
    expect(
      descricaoDoAnel({ refeicoes: true, treino: "parcial", agua: false }, { numero: 12, hoje: true, selecionado: true }),
    ).toBe("Dia 12. hoje, selecionado. Refeições: cumprido, Treino: em andamento, Água: pendente")
    expect(html(<Anel agua={false} />)).toContain('aria-label="Água: pendente"')
  })
})

describe("Arco", () => {
  it("limita o valor entre 0 e 1", () => {
    expect(marcasDoArco(2).every((m) => m.acesa)).toBe(true)
    expect(marcasDoArco(-1).filter((m) => m.acesa)).toHaveLength(1)
    expect(progressoDoArco(5)).toBe(progressoDoArco(1))
  })

  it("acende metade das marcas em 50%", () => {
    expect(marcasDoArco(0.5).filter((m) => m.acesa)).toHaveLength(13)
  })

  it("aria-label inclui o número e a legenda do centro", () => {
    expect(descricaoDoArco(0.6, { rotulo: "Calorias", numero: 1440, legenda: "de 2400 kcal" })).toBe(
      "Calorias: 60%, 1440 de 2400 kcal",
    )
    expect(descricaoDoArco(0, { numero: 0 })).toBe("0%, 0")
    expect(html(<Arco valor={0.5} numero="50" legenda="kcal" />)).toContain('aria-label="50%, 50 kcal"')
  })

  it("concluído troca o número por check; ids de gradiente são únicos", () => {
    const saida = html(
      <>
        <Arco valor={1} numero="100" concluido rotulo="Água" />
        <Arco valor={0.5} numero="50" legenda="kcal" />
      </>,
    )
    expect(saida).toContain('aria-label="Água: 100%"')
    expect(saida).not.toContain(">100<")
    expect(saida).toContain(">50<")
    const ids = [...saida.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(2)
  })
})

describe("BarraProgresso", () => {
  it("percentual preso entre 0 e 100", () => {
    expect(percentualDaBarra(1500, 3000)).toBe(50)
    expect(percentualDaBarra(400, 100)).toBe(100)
    expect(percentualDaBarra(-5, 100)).toBe(0)
    expect(percentualDaBarra(5, 0)).toBe(0)
  })

  it("mostra os números e expõe progressbar nomeada", () => {
    const saida = html(<BarraProgresso valor={1500} max={3000} rotulo="Água" unidade="ml" />)
    expect(saida).toContain("<b>1500</b> / 3000 ml · 50%")
    expect(saida).toContain('role="progressbar" aria-valuenow="1500"')
    expect(saida).toContain('aria-label="Água"')
  })
})

describe("Colunas", () => {
  const dados = [
    { valor: 95, rotulo: "S1", selecionado: true },
    { valor: 50, rotulo: "S2", atual: true },
  ]

  it("alturas proporcionais", () => {
    expect(alturaDaColuna(100)).toBe(112)
    expect(alturaDaColuna(50)).toBe(56)
  })

  it("o topo da linha de meta coincide com o topo de uma coluna no mesmo valor", () => {
    for (const meta of [50, 90, 100]) {
      // rótulo 16 + gap 4 + altura + 8 do SVG; a linha tem 1px acima do bottom.
      const topoDaColuna = 16 + 4 + alturaDaColuna(meta) + 8
      expect(posicaoDaMeta(meta) + 1).toBe(topoDaColuna)
    }
  })

  it("marca quem atinge a meta, a atual e a selecionada, e diz os valores", () => {
    const saida = html(<Colunas dados={dados} />)
    expect(saida).toContain("k-coluna is-ok is-sel")
    expect(saida).toContain("k-coluna is-atual")
    expect(saida).toContain(
      'aria-label="Aderência por semana: S1 95% (selecionado); S2 50% (atual). Meta 90%."',
    )
  })

  it("valor null: coluna vazia, sem altura e dita como sem dado", () => {
    expect(alturaDaColuna(null)).toBe(0)
    const saida = html(<Colunas meta={100} rotulo="Semana" dados={[{ valor: 100, rotulo: "1" }, { valor: null, rotulo: "2" }]} />)
    expect(saida).toContain("k-coluna is-ok")
    expect(saida).toContain("k-coluna is-vazia")
    expect(contar(saida, ">·<")).toBe(1)
    expect(saida).toContain('aria-label="Semana: 1 100%; 2 sem dado. Meta 100%."')
  })
})

describe("Copos, Marcadores e Medalha", () => {
  it("Copos: 11 por padrão, com contagem em texto", () => {
    const saida = html(<Copos cheios={4} />)
    expect(saida).toContain('aria-label="4 de 11 copos"')
    expect(contar(saida, 'class="k-copo is-cheio"')).toBe(4)
    expect(contar(saida, 'class="k-copo')).toBe(12) // 11 copos + o contêiner
  })

  it("Marcadores: check só nos feitos", () => {
    const saida = html(<Marcadores feitos={2} />)
    expect(saida).toContain('aria-label="2 de 5"')
    expect(contar(saida, "<svg")).toBe(2)
  })

  it("Medalha bloqueada é tracejada e diz 'bloqueada' só ao leitor de tela", () => {
    const bloqueada = html(<Medalha rotulo="30 dias" glifo="30" conquistada={false} />)
    expect(bloqueada).toContain("stroke-dasharray")
    expect(bloqueada).toContain('<span class="visualmente-oculto">bloqueada</span>')
    const conquistada = html(<Medalha rotulo="Recorde" glifo="recorde" />)
    expect(conquistada).not.toContain("bloqueada")
  })

  it("Medalha 'coluna' desenha a coluna clássica, não as barras nem um texto", () => {
    const coluna = html(<Medalha rotulo="Atleta" glifo="coluna" />)
    expect(coluna).toContain('data-glifo="coluna"')
    expect(coluna).not.toContain("k-medalha__num")
    expect(html(<Medalha rotulo="Constância" glifo="colunas" />)).not.toContain('data-glifo="coluna"')
  })
})

describe("GraficoLinha", () => {
  it("domínio Y: marcas inteiras, faixa mínima de 2 e no máximo 4 marcas", () => {
    expect(dominioY([78.1, 78.3])).toEqual({ min: 78, max: 80, marcas: [78, 79, 80] })
    expect(dominioY([77, 79.1])).toEqual({ min: 77, max: 80, marcas: [77, 78, 79, 80] })
    expect(dominioY([70.2, 84.6]).marcas).toEqual([70, 75, 80, 85])
    expect(dominioY([])).toEqual({ min: 0, max: 2, marcas: [0, 2] })
  })

  it("escala: x de ponta a ponta da área útil, y invertido", () => {
    const area = { largura: 200, altura: 100, esquerda: 10, direita: 10, topo: 10, base: 10 }
    const e = escala([0, 10], { min: 0, max: 10, marcas: [] }, area)
    expect([e.x(0), e.x(10), e.y(0), e.y(10)]).toEqual([10, 190, 90, 10])
    expect(escala([5, 5], { min: 0, max: 10, marcas: [] }, area).x(5)).toBe(100)
  })

  it("caminhos: linha e área fechada na base; área exige dois pontos", () => {
    const pts = [{ x: 0, y: 5 }, { x: 10, y: 0 }]
    expect(caminhoLinha(pts)).toBe("M0.0 5.0L10.0 0.0")
    expect(caminhoArea(pts, 20)).toBe("M0.0 5.0L10.0 0.0L10.0 20.0L0.0 20.0Z")
    expect(caminhoArea([{ x: 0, y: 0 }], 20)).toBe("")
  })

  const base = {
    pontos: [{ x: 0, y: 79 }, { x: 1, y: 78.6 }, { x: 2, y: 78.4 }],
    linha: [{ x: 0, y: 79 }, { x: 1, y: 78.8 }, { x: 2, y: 78.6 }],
    dominioX: [0, 2] as const,
    rotulosX: [{ x: 0, texto: "12 nov" }, { x: 2, texto: "14 nov" }],
    descricao: "Peso 78,6 kg, −0,4 kg em 3 dias",
  }

  it("é uma imagem com resumo em texto; desenha pontos, linha e o ponto atual", () => {
    const saida = html(<GraficoLinha {...base} />)
    expect(saida).toContain('role="img" aria-label="Peso 78,6 kg, −0,4 kg em 3 dias"')
    expect(contar(saida, 'class="k-grafico__ponto"')).toBe(3)
    expect(contar(saida, 'class="k-grafico__linha"')).toBe(1)
    expect(contar(saida, 'class="k-grafico__atual"')).toBe(1)
    expect(saida).toContain(">12 nov</text>")
  })

  it("a meta só aparece quando é passada", () => {
    expect(html(<GraficoLinha {...base} />)).not.toContain("k-grafico__meta")
    expect(html(<GraficoLinha {...base} meta={{ valor: 77, rotulo: "meta 77,0" }} />)).toContain(">meta 77,0</text>")
  })

  it("um ponto só: sem linha nem área, mas com o ponto atual", () => {
    const saida = html(<GraficoLinha {...base} pontos={[{ x: 0, y: 79 }]} linha={[{ x: 0, y: 79 }]} dominioX={[0, 0]} />)
    expect(saida).not.toContain("k-grafico__linha")
    expect(contar(saida, 'class="k-grafico__atual"')).toBe(1)
  })
})
