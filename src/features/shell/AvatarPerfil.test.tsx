import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { AvatarPerfil } from "./AvatarPerfil"

const html = (nome?: string | null) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AvatarPerfil nome={nome} />
    </MemoryRouter>,
  )

describe("AvatarPerfil", () => {
  it("é um link para o Perfil com nome acessível 'Perfil'", () => {
    const h = html("Atleta")
    expect(h).toContain('href="/perfil"')
    expect(h).toContain('aria-label="Perfil"')
  })

  it("mostra as iniciais do nome, ignorando partículas", () => {
    expect(html("Atleta")).toContain(">A</span>")
    expect(html("Maria da Silva")).toContain(">MS</span>")
  })

  it("sem nome, mostra o ícone de perfil", () => {
    for (const nome of [undefined, null, "", "   "]) {
      const h = html(nome)
      expect(h).not.toContain("avatar-perfil__iniciais")
      expect(h).toContain("<svg")
    }
  })
})
