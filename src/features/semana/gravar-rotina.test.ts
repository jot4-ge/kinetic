import { describe, expect, it } from "vitest"
import type { RotinaDeTreino, Usuario } from "@/types"
import { gravarRotina } from "./gravar-rotina"

const usuario = { id: "u", nome: "Atleta", rotina_treino: undefined } as unknown as Usuario
const rotina: RotinaDeTreino = { treinos: [{ dia_da_semana: "Segunda", horario: "18:30", duracao_min: 60 }] }

describe("gravarRotina", () => {
  it("salva o Usuario com a Rotina nova e o devolve, sem tocar no resto", async () => {
    const salvos: Usuario[] = []
    const gravado = await gravarRotina({ salvar: async (u) => void salvos.push(u) }, usuario, rotina)
    expect(salvos).toEqual([{ ...usuario, rotina_treino: rotina }])
    expect(gravado).toEqual(salvos[0])
    expect(usuario.rotina_treino).toBeUndefined()
  })

  it("se a gravação falha, o erro sobe (a tela mostra o aviso)", async () => {
    await expect(
      gravarRotina({ salvar: async () => Promise.reject(new Error("falhou")) }, usuario, rotina),
    ).rejects.toThrow("falhou")
  })
})
