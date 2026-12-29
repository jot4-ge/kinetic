import { describe, expect, it } from "vitest"
import { renderToStaticMarkup as html } from "react-dom/server"
import { BarraProgresso, Escolha, EscolhaMultipla, Passo } from "./index"

const base = { numero: 4, total: 9, titulo: "Horários", onContinuar: () => {} }

describe("Passo", () => {
  it("diz o passo em texto e na barra, com um h1 e um só botão primário", () => {
    const saida = html(<Passo {...base} onVoltar={() => {}}>x</Passo>)
    expect(saida).toContain("<span>Passo 4 de 9</span>")
    expect(saida).toContain('aria-valuenow="4" aria-valuemin="0" aria-valuemax="9" aria-valuetext="Passo 4 de 9"')
    expect(saida.match(/<h1/g)).toHaveLength(1)
    expect(saida.match(/k-botao--primario/g)).toHaveLength(1)
    expect(saida).toContain('type="submit"')
  })

  it("sem onVoltar não há Voltar; o ornamento e o erro só saem quando pedidos", () => {
    const saida = html(<Passo {...base}>x</Passo>)
    expect(saida).not.toContain("Voltar")
    expect(saida).not.toContain("k-passo__ornamento")
    expect(saida).not.toContain('role="alert"')
    expect(html(<Passo {...base} ornamento erro="Tente de novo.">x</Passo>)).toMatch(/k-passo__ornamento.*role="alert">Tente de novo\./)
  })
})

describe("peças do onboarding", () => {
  it("BarraProgresso sem `texto` continua com valor e percentual", () => {
    expect(html(<BarraProgresso valor={1} max={4} />)).toContain("<b>1</b> / 4 · 25%")
  })

  it("Escolha: a linha de apoio só sai na opção que a tem", () => {
    const saida = html(<Escolha rotulo="Nível" valor={null} opcoes={[{ valor: "a", rotulo: "A", apoio: "Explica" }, { valor: "b", rotulo: "B" }]} />)
    expect(saida.match(/k-escolha__apoio/g)).toHaveLength(1)
  })

  it("EscolhaMultipla: o erro é ligado ao grupo", () => {
    const saida = html(<EscolhaMultipla rotulo="Dias" valores={[]} onChange={() => {}} opcoes={[{ valor: "a", rotulo: "A" }]} erro="Marque um." />)
    const id = /aria-describedby="([^"]+)"/.exec(saida)![1]
    expect(saida).toContain(`<span id="${id}" class="k-escolha__erro">Marque um.</span>`)
  })
})
