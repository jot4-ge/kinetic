import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import { Botao } from "./Botao/Botao"
import { Campo } from "./Campo/Campo"
import { Cartao } from "./Cartao/Cartao"
import { Etiqueta } from "./Etiqueta/Etiqueta"
import { Frontao } from "./Frontao/Frontao"
import { Icone } from "./Icone/Icone"
import { Metrica } from "./Metrica/Metrica"
import { Simbolo } from "./Simbolo/Simbolo"

describe("Icone e Simbolo", () => {
  it("sem rótulo são decorativos", () => {
    for (const saida of [html(<Icone nome="gota" />), html(<Simbolo />)]) {
      expect(saida).toContain('aria-hidden="true"')
      expect(saida).not.toContain("role=")
    }
  })

  it("com rótulo viram imagem nomeada", () => {
    const saida = html(<Icone nome="gota" rotulo="Água" />)
    expect(saida).toContain('role="img"')
    expect(saida).toContain('aria-label="Água"')
    expect(saida).not.toContain("aria-hidden")
  })

  it("Simbolo sobre o Hero troca a classe de cor", () => {
    expect(html(<Simbolo sobreHero tamanho={30} />)).toContain("k-simbolo--hero")
  })
})

describe("Etiqueta, Frontao e Cartao", () => {
  it("Etiqueta usa a tipografia ui e o tom ouro por padrão", () => {
    expect(html(<Etiqueta>Treino</Etiqueta>)).toContain('class="ui-etiqueta k-etiqueta k-etiqueta--ouro"')
  })

  it("Frontao é h1 na tela e h2 na seção, com filete decorativo", () => {
    expect(html(<Frontao>Hoje</Frontao>)).toMatch(/^<h1/)
    const secao = html(<Frontao nivel="secao">Água</Frontao>)
    expect(secao).toMatch(/^<h2/)
    expect(secao).toContain('class="k-frontao__filete" aria-hidden="true"')
  })

  it("Cartao: variante, sombra só quando sobreposto e título como Frontão de seção", () => {
    const simples = html(<Cartao>x</Cartao>)
    expect(simples).toContain("k-cartao--padrao")
    expect(simples).not.toContain("sobreposto")
    const completo = html(<Cartao variante="livre" sobreposto titulo="Extra" como="article" />)
    expect(completo).toMatch(/^<article class="k-cartao k-cartao--livre k-cartao--sobreposto"/)
    expect(completo).toContain("k-frontao--secao")
  })
})

describe("Botao", () => {
  it("é type=button e primário por padrão", () => {
    const saida = html(<Botao>Registrar</Botao>)
    expect(saida).toContain('type="button"')
    expect(saida).toContain("k-botao--primario")
    expect(saida).not.toContain("k-botao--icone")
  })

  it("só ícone leva o rótulo no aria-label; disabled é repassado", () => {
    const saida = html(<Botao icone="adicionar" rotulo="Adicionar" disabled />)
    expect(saida).toContain("k-botao--icone")
    expect(saida).toContain('aria-label="Adicionar"')
    expect(saida).toContain("disabled")
  })
})

describe("Campo", () => {
  it("liga rótulo, input e erro", () => {
    const saida = html(<Campo id="peso" rotulo="Peso" erro="Informe o peso" defaultValue="80" />)
    expect(saida).toContain('for="peso"')
    expect(saida).toContain('aria-invalid="true"')
    expect(saida).toContain('aria-describedby="peso-msg"')
    expect(saida).toContain('id="peso-msg" class="k-campo__erro">Informe o peso')
  })

  it("gera id único por instância e não marca inválido sem erro", () => {
    const saida = html(
      <>
        <Campo rotulo="Peso" />
        <Campo rotulo="Peso" />
      </>,
    )
    const ids = [...saida.matchAll(/<input id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(2)
    expect(saida).not.toContain("aria-invalid")
    expect(saida).not.toContain("aria-describedby")
  })
})

describe("Metrica", () => {
  it("mostra rótulo, valor, unidade e nota; destaque é opcional", () => {
    const saida = html(<Metrica rotulo="Meta" valor={2400} unidade="kcal" nota="por dia" destaque />)
    expect(saida).toContain("k-metrica--destaque")
    expect(saida).toContain(">2400<")
    expect(saida).toContain(">kcal<")
    expect(saida).toContain(">por dia<")
  })
})
