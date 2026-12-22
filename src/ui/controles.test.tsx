// Marcação dos controles. A interação (cliques e teclado) está em
// e2e/ui-interacao.spec.ts.

import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import { Navegacao } from "./Navegacao/Navegacao"
import { Numero } from "./Numero/Numero"
import { Seguiu } from "./Seguiu/Seguiu"
import { Escolha } from "./Escolha/Escolha"
import { Painel } from "./Painel/Painel"
import { LinhaNavegacao } from "./LinhaNavegacao/LinhaNavegacao"
import { DiasSemana } from "./DiasSemana/DiasSemana"
import { LinhaDia } from "./LinhaDia/LinhaDia"
import { Marca } from "./Marca/Marca"
import { MarcoLinhaDoTempo } from "./MarcoLinhaDoTempo/MarcoLinhaDoTempo"
import { Icone } from "./Icone/Icone"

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

describe("Escolha", () => {
  const opcoes = [
    { valor: "a", rotulo: "Corrida" },
    { valor: "b", rotulo: "Natação" },
  ] as const

  it("um rádio por opção, com a legenda do grupo", () => {
    const saida = html(<Escolha rotulo="Tipo de atividade" opcoes={opcoes} valor="b" />)
    expect(saida.match(/type="radio"/g)).toHaveLength(2)
    expect(saida).toContain(">Tipo de atividade</legend>")
    expect(saida).toMatch(/k-escolha__opcao is-ativo"><input type="radio" class="k-escolha__radio" name="[^"]+" checked="" value="b"/)
  })

  it("erro fica ligado ao grupo por aria-describedby", () => {
    const saida = html(<Escolha rotulo="Tipo" opcoes={opcoes} valor={null} erro="Escolha o tipo." />)
    const id = saida.match(/aria-describedby="([^"]+)"/)?.[1]
    expect(id).toBeTruthy()
    expect(saida).toContain(`id="${id}" class="k-escolha__erro">Escolha o tipo.</span>`)
    expect(saida).not.toContain("is-ativo")
  })

  it("variante segmentada: mesma estrutura de rádios, com a classe da faixa", () => {
    const saida = html(<Escolha rotulo="Período" opcoes={opcoes} valor="a" variante="segmentada" colunas={2} />)
    expect(saida).toContain('class="k-escolha k-escolha--segmentada"')
    expect(saida.match(/type="radio"/g)).toHaveLength(2)
    expect(html(<Escolha rotulo="Tipo" opcoes={opcoes} valor="a" />)).not.toContain("segmentada")
  })
})

describe("Painel", () => {
  it("diálogo nomeado pelo título, com botão Fechar rotulado", () => {
    const saida = html(
      <Painel aberto onFechar={() => {}} titulo="Adicionar atividade">
        <p>conteúdo</p>
      </Painel>,
    )
    const id = saida.match(/<dialog[^>]*aria-labelledby="([^"]+)"/)?.[1]
    expect(id).toBeTruthy()
    expect(saida).toContain(`id="${id}" class="ui-titulo-secao k-painel__titulo">Adicionar atividade</h2>`)
    expect(saida).toContain('aria-label="Fechar"')
    expect(saida).toContain("<p>conteúdo</p>")
  })

  it("fechado não renderiza o conteúdo (o formulário recomeça a cada abertura)", () => {
    const saida = html(
      <Painel aberto={false} onFechar={() => {}} titulo="X">
        <p>conteúdo</p>
      </Painel>,
    )
    expect(saida).not.toContain("conteúdo")
  })
})

describe("LinhaNavegacao (fase 6a)", () => {
  it("é um link real com título, apoio e ícones decorativos", () => {
    const saida = html(<LinhaNavegacao href="/historico" titulo="Eras" apoio="3 planos · desde 2 mar" icone="lista" />)
    expect(saida).toMatch(/^<a href="\/historico" class="k-linha-nav">/)
    expect(saida).toContain('<span class="k-linha-nav__titulo">Eras</span>')
    expect(saida).toContain('<span class="k-linha-nav__apoio">3 planos · desde 2 mar</span>')
    expect(saida.match(/aria-hidden="true"/g)).toHaveLength(4) // 2 contêineres + 2 svgs
  })

  it("sem apoio, sem a linha", () => {
    expect(html(<LinhaNavegacao href="/calendario" titulo="Calendário" icone="calendario" />)).not.toContain("k-linha-nav__apoio")
  })
})

describe("DiasSemana (fase 6a)", () => {
  const dias = [
    { id: "dom", letra: "D", nome: "Domingo" },
    { id: "seg", letra: "S", nome: "Segunda-feira", destacado: true },
    { id: "ter", letra: "T", nome: "Terça-feira" },
  ]

  it("lista com rótulo; destaque dito em texto, não só pela cor", () => {
    const saida = html(<DiasSemana rotulo="Dias de treino" dias={dias} rotuloDestaque="dia de treino" />)
    expect(saida).toContain('<ul class="k-dias" aria-label="Dias de treino">')
    expect(saida).toContain('<span class="visualmente-oculto">Segunda-feira, dia de treino</span>')
    expect(saida).toContain('<span class="visualmente-oculto">Domingo</span>')
    expect(saida.match(/is-destacado/g)).toHaveLength(1)
    expect(saida).not.toContain("<button")
  })

  it("com onSelect, só os destacados viram botões, com a ação no rótulo", () => {
    const saida = html(
      <DiasSemana rotulo="Dias" dias={dias} rotuloDestaque="dia de treino" rotuloAcao="editar horário" onSelect={() => {}} />,
    )
    expect(saida.match(/<button/g)).toHaveLength(1)
    expect(saida).toContain('aria-label="Segunda-feira, dia de treino: editar horário"')
  })
})

// ─── Fase 6b ──────────────────────────────────────────────────────────────────

describe("LinhaDia", () => {
  const base = { anel: <svg />, rotuloAnel: "Dia 9: refeições 5 de 5, treino feito, água 80%", titulo: "Ter 9 dez" }

  it("com href é um link de linha inteira; o anel tem nome próprio (role img)", () => {
    const h = html(<LinhaDia {...base} href="/dia/2026-12-09" valor="96%" valorDestaque detalhe="Refeições 5 de 5 · Descanso" data="2026-12-09" />)
    expect(h.startsWith('<a href="/dia/2026-12-09" class="k-linha-dia is-link" data-data="2026-12-09">')).toBe(true)
    expect(h).toContain('<span class="k-linha-dia__anel" role="img" aria-label="Dia 9: refeições 5 de 5, treino feito, água 80%"><span class="k-linha-dia__anel-desenho" aria-hidden="true"><svg></svg></span></span>')
    expect(h).toContain('<span class="k-linha-dia__valor is-destaque">96%</span>')
    expect(h).toContain('<span class="k-linha-dia__detalhe">Refeições 5 de 5 · Descanso</span>')
  })

  it("sem href não é link; sem valor, etiqueta, detalhe ou marcas, nada vazio", () => {
    const h = html(<LinhaDia {...base} />)
    expect(h.startsWith('<div class="k-linha-dia">')).toBe(true)
    expect(h).not.toContain("<a")
    for (const c of ["__valor", "__etiqueta", "__detalhe", "__marcas"]) expect(h).not.toContain(`k-linha-dia${c}`)
  })

  it("etiqueta e marcas aparecem nos seus encaixes", () => {
    const h = html(<LinhaDia {...base} etiqueta={<b>HOJE</b>} marcas={<i>chip</i>} />)
    expect(h).toContain('<span class="k-linha-dia__etiqueta"><b>HOJE</b></span>')
    expect(h).toContain('<span class="k-linha-dia__marcas"><i>chip</i></span>')
  })
})

describe("Marca", () => {
  it("chip de informação (não é botão), neutra por padrão, com ícone opcional", () => {
    const h = html(<Marca icone="peso">78,4 kg</Marca>)
    expect(h.startsWith('<span class="k-marca k-marca--neutra">')).toBe(true)
    expect(h).toContain("<span>78,4 kg</span>")
    expect(h).toContain("<svg")
    expect(h).not.toContain("<button")
  })

  it("ouro e tracejada", () => {
    expect(html(<Marca tom="ouro">Jiu-jítsu · 20:00 · 60 min</Marca>)).toContain('class="k-marca k-marca--ouro"')
    const tracejada = html(<Marca tracejada>Jiu-jítsu · registro anterior</Marca>)
    expect(tracejada).toContain('class="k-marca k-marca--neutra k-marca--tracejada"')
    expect(tracejada).not.toContain("<svg")
  })
})

describe("MarcoLinhaDoTempo", () => {
  it("é um <li> com o trilho decorativo; o atual se distingue por classe", () => {
    const h = html(<ol><MarcoLinhaDoTempo atual>Era 2</MarcoLinhaDoTempo><MarcoLinhaDoTempo>Era 1</MarcoLinhaDoTempo></ol>)
    expect(h).toContain('<li class="k-marco is-atual"><span class="k-marco__trilho" aria-hidden="true"><span class="k-marco__ponto"></span></span><div class="k-marco__conteudo">Era 2</div></li>')
    expect(h).toContain('<li class="k-marco"><span class="k-marco__trilho"')
  })
})

describe("Icone 'peso' (fase 6b)", () => {
  it("desenha o peso, decorativo", () => {
    const h = html(<Icone nome="peso" />)
    expect(h).toContain('aria-hidden="true"')
    expect(h).toContain('d="M7.5 8.5h9l2 11h-13z"')
  })
})
