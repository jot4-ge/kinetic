import { describe, expect, it } from "vitest"
import pacote from "../../package.json"
import { VERSAO_APP } from "./versao"

describe("VERSAO_APP", () => {
  it("é a versão do package.json, injetada por define", () => {
    expect(VERSAO_APP).toBe(pacote.version)
    expect(VERSAO_APP).toMatch(/^\d+\.\d+\.\d+/)
  })
})
