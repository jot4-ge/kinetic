import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import * as ui from "./index"

const { Hero } = ui

describe("Hero", () => {
  it("expandido: eyebrow, h1, subtítulo e avatar decorativo", () => {
    const saida = html(<Hero eyebrow="Quarta" titulo="Treino A" subtitulo="6 refeições" />)
    expect(saida).toContain('<h1 class="k-hero__titulo">Treino A</h1>')
    expect(saida).toContain("6 refeições")
    expect(saida).toContain('class="k-hero__avatar" aria-hidden="true"')
    expect(saida).toContain('viewBox="0 0 390 324"')
  })

  it("compacto: sem subtítulo e com outro enquadramento; ação substitui o avatar", () => {
    const saida = html(<Hero compacto titulo="Hoje" subtitulo="some" acao={<button>Editar</button>} />)
    expect(saida).toContain("k-hero--compacto")
    expect(saida).toContain('viewBox="0 70 390 128"')
    expect(saida).not.toContain("some")
    expect(saida).not.toContain("k-hero__avatar")
    expect(saida).toContain("<button>Editar</button>")
  })

  it("o estado troca os veios", () => {
    expect(html(<Hero titulo="x" />)).toContain("--hero-veio-1")
    expect(html(<Hero titulo="x" estado="descanso" />)).toContain("--hero-veio-2")
    expect(html(<Hero titulo="x" estado="cumprido" />)).toContain("--hero-veio-3")
  })

  it("ids de gradiente e filtro são únicos por instância e referenciados", () => {
    const saida = html(
      <>
        <Hero titulo="a" />
        <Hero titulo="b" />
      </>,
    )
    const ids = [...saida.matchAll(/<(?:linearGradient|radialGradient|filter) id="([^"]+)"/g)].map((m) => m[1])
    expect(ids).toHaveLength(8)
    expect(new Set(ids).size).toBe(8)
    for (const id of ids) expect(saida).toContain(`url(#${id})`)
  })
})

describe("Hero: encaixe extra", () => {
  it("desenha o extra no pé do Hero só quando é passado", () => {
    expect(html(<Hero titulo="Progresso" extra={<span>seletor</span>} />)).toContain(
      '<div class="k-hero__extra"><span>seletor</span></div>',
    )
    expect(html(<Hero titulo="Progresso" />)).not.toContain("k-hero__extra")
  })
})

describe("Hero: eyebrow como nó (fase 6b)", () => {
  it("aceita a trilha com link, sem escapar o HTML", () => {
    const h = html(
      <Hero titulo="Diário" eyebrow={<nav aria-label="Trilha"><a href="/perfil">Perfil</a> › Diário</nav>} />,
    )
    expect(h).toContain('<div class="ui-etiqueta k-hero__eyebrow"><nav aria-label="Trilha"><a href="/perfil">Perfil</a> › Diário</nav></div>')
  })
})

describe("index", () => {
  it("reexporta os 29 componentes (19 do DS + Painel e Escolha, fase 4, GraficoLinha, fase 5, LinhaNavegacao e DiasSemana, fase 6a, LinhaDia, Marca e MarcoLinhaDoTempo, fase 6b, EscolhaMultipla, ADR-0032, e Passo, ADR-0033)", () => {
    expect(Object.keys(ui)).toHaveLength(29)
  })
})
