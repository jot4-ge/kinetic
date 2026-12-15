// Marcação dos controles. A interação (cliques e teclado) está em
// e2e/ui-interacao.spec.ts.

import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import { Navegacao } from "./Navegacao/Navegacao"
import { Numero } from "./Numero/Numero"
import { Seguiu } from "./Seguiu/Seguiu"

describe("Seguiu", () => {
  it("sem valor, nenhuma posição pressionada", () => {
    const saida = html(<Seguiu rotulo="Almoço" />)
    expect(saida).toContain('role="group" aria-label="Almoço"')
    expect(saida.match(/aria-pressed="false"/g)).toHaveLength(2)
    expect(saida).not.toContain("is-ativo")
  })

  it("controlado: marca só a posição do valor", () => {
    const saida = html(<Seguiu valor="nao" />)
    expect(saida).toMatch(/k-seguiu__btn--nao is-ativo" aria-pressed="true"/)
    expect(saida).toMatch(/k-seguiu__btn--seguiu" aria-pressed="false"/)
  })
})

describe("Numero", () => {
  it("botões têm rótulo acessível com o nome do campo", () => {
    const saida = html(<Numero rotulo="Peso" valor={80} unidade="kg" />)
    expect(saida).toContain('aria-label="Diminuir Peso"')
    expect(saida).toContain('aria-label="Aumentar Peso"')
    expect(saida).toContain(">80<")
  })
})

describe("Navegacao", () => {
  it('só o destino ativo leva aria-current="page"', () => {
    const saida = html(<Navegacao ativo="semana" />)
    expect(saida.match(/aria-current="page"/g)).toHaveLength(1)
    expect(saida).toMatch(/href="#semana" class="k-nav__item is-ativo" aria-current="page"/)
    expect(saida).not.toContain("k-nav__marca")
  })

  it("lateral mostra símbolo e wordmark", () => {
    const saida = html(<Navegacao ativo="hoje" modo="lateral" />)
    expect(saida).toContain("k-nav--lateral")
    expect(saida).toContain(">KINETIC<")
  })

  it("usa o href do item quando informado", () => {
    const itens = [
      { id: "hoje", rotulo: "Hoje", icone: "hoje" as const, href: "/hoje" },
      { id: "semana", rotulo: "Semana", icone: "calendario" as const },
    ]
    const saida = html(<Navegacao ativo="hoje" itens={itens} />)
    expect(saida).toContain('href="/hoje"')
    expect(saida).toContain('href="#semana"')
  })

  it("rodapé só aparece na lateral", () => {
    const rodape = <span>Atleta</span>
    expect(html(<Navegacao ativo="hoje" modo="lateral" rodape={rodape} />)).toContain(
      '<div class="k-nav__rodape"><span>Atleta</span></div>',
    )
    expect(html(<Navegacao ativo="hoje" rodape={rodape} />)).not.toContain("k-nav__rodape")
  })
})
