// Sincronização do Banco de exercícios (ADR-0031), sobre fake-indexeddb. O segundo
// argumento de openDb faz o papel de outra versão do app, com outro Banco.
import "fake-indexeddb/auto"

import { afterEach, describe, expect, it, vi } from "vitest"
import { openDb, type RotinaIDB } from "./db"
import { createIdbAdapter } from "./adapter"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { lerBackup } from "@/features/backup/backup-core"
import type { Exercicio, ExercicioId, PlanoId } from "@/types"
import textoAtleta from "../../../e2e/fixtures/backup-atleta.json?raw"

let contador = 0
const nomeDoBanco = () => `test-sincronizar-${++contador}`

const [primeiro, segundo, terceiro] = BANCO_EXERCICIOS
const novo: Exercicio = {
  id: "exercicio-novo" as ExercicioId,
  nome: "Exercício novo",
  grupos_musculares: ["Panturrilha"],
  series: 3,
  repeticao: { tipo: "Fixo", valor: 12 },
}
const bancoNovo = [...BANCO_EXERCICIOS, novo]
// App antigo: sem os três últimos exercícios e com outro nome no primeiro.
const bancoAntigo = [{ ...primeiro, nome: "Nome antigo" }, ...BANCO_EXERCICIOS.slice(1, -3)]

const ordenar = (lista: readonly Exercicio[]) => [...lista].sort((a, b) => (a.id < b.id ? -1 : 1))
const exerciciosDe = async (db: RotinaIDB) => ordenar(await db.getAll("exercicios"))

/** Fecha e abre de novo, como a pessoa faz depois de atualizar o app. */
async function reabrir(db: RotinaIDB, banco?: readonly Exercicio[]) {
  db.close()
  return openDb(db.name, banco)
}

function backupDoAtleta() {
  const lido = lerBackup(textoAtleta)
  if (!lido.ok) throw new Error("fixture inválida")
  return lido.backup.conteudo
}

afterEach(() => { vi.restoreAllMocks() })

describe("base antiga com Banco novo", () => {
  it("grava só os que faltam e o nome que mudou", async () => {
    const antiga = await openDb(nomeDoBanco(), bancoAntigo)
    const put = vi.spyOn(IDBObjectStore.prototype, "put")
    const db = await reabrir(antiga, bancoNovo)

    expect(put.mock.calls.map(([e]) => (e as Exercicio).id)).toEqual(
      [primeiro.id, ...BANCO_EXERCICIOS.slice(-3).map(e => e.id), novo.id],
    )
    expect(await exerciciosDe(db)).toEqual(ordenar(bancoNovo))
  })

  it("séries, repetições e grupos já gravados ficam como estão, mesmo com o nome corrigido", async () => {
    const gravado: Exercicio = { ...primeiro, nome: "Nome antigo", series: 9, repeticao: { tipo: "Falha" }, grupos_musculares: ["Costas"] }
    const soPrescricao: Exercicio = { ...segundo, series: 9 }
    const db = await reabrir(await openDb(nomeDoBanco(), [gravado, soPrescricao]))

    expect(await db.get("exercicios", primeiro.id)).toEqual({ ...gravado, nome: primeiro.nome })
    expect(await db.get("exercicios", segundo.id)).toEqual(soPrescricao)
  })

  it("exercício ausente da store volta; id fora do Banco fica intacto", async () => {
    const antiga = await openDb(nomeDoBanco())
    await antiga.delete("exercicios", terceiro.id)
    await antiga.put("exercicios", novo)
    const db = await reabrir(antiga)

    expect(await exerciciosDe(db)).toEqual(ordenar(bancoNovo))
  })
})

describe("idempotência e duas abas", () => {
  it("abrir de novo não grava nada", async () => {
    const primeira = await openDb(nomeDoBanco())
    const put = vi.spyOn(IDBObjectStore.prototype, "put")
    const db = await reabrir(primeira)

    expect(put).not.toHaveBeenCalled()
    expect(await exerciciosDe(db)).toEqual(ordenar(BANCO_EXERCICIOS))
  })

  it("duas aberturas ao mesmo tempo gravam uma vez só", async () => {
    const antiga = await openDb(nomeDoBanco(), bancoAntigo)
    antiga.close()
    const put = vi.spyOn(IDBObjectStore.prototype, "put")
    const [a, b] = await Promise.all([openDb(antiga.name), openDb(antiga.name)])

    expect(put).toHaveBeenCalledTimes(4)
    expect(await exerciciosDe(a)).toEqual(ordenar(BANCO_EXERCICIOS))
    expect(await exerciciosDe(b)).toEqual(ordenar(BANCO_EXERCICIOS))
  })
})

describe("dados do usuário e backup", () => {
  it("só o store de exercícios é aberto, e os dados do usuário não mudam", async () => {
    const antiga = await openDb(nomeDoBanco(), bancoAntigo)
    await createIdbAdapter(antiga).backup.substituirTudo(backupDoAtleta())
    const antes = await createIdbAdapter(antiga).backup.lerTudo(ID_USUARIO_LOCAL)
    for (const lista of [antes.planos, antes.registros, antes.pesos, antes.atividades]) expect(lista.length).toBeGreaterThan(0)

    const transacao = vi.spyOn(IDBDatabase.prototype, "transaction")
    const db = await reabrir(antiga, bancoNovo)
    expect(new Set(transacao.mock.calls.map(([stores]) => stores))).toEqual(new Set(["exercicios"]))
    transacao.mockRestore()

    expect(await createIdbAdapter(db).backup.lerTudo(ID_USUARIO_LOCAL)).toEqual(antes)
  })

  it("backup importado depois da sincronização não mexe nos exercícios, e o Plano acha todos", async () => {
    const db = await reabrir(await openDb(nomeDoBanco(), bancoAntigo))
    await createIdbAdapter(db).backup.substituirTudo(backupDoAtleta())

    const exercicios = await exerciciosDe(db)
    expect(exercicios).toEqual(ordenar(BANCO_EXERCICIOS))
    const ids = new Set(exercicios.map(e => e.id))
    const usados = backupDoAtleta().planos.flatMap(p => p.sessoes_treino.flatMap(s => s.slots.flatMap(v => v.opcoes.map(o => o.exercicio_id))))
    expect(usados.length).toBeGreaterThan(0)
    expect(usados.filter(id => !ids.has(id))).toEqual([])
  })

  it("backup de app mais novo: o exercício desconhecido chega quando o app é atualizado", async () => {
    const conteudo = backupDoAtleta()
    const comNovo = {
      ...conteudo,
      planos: conteudo.planos.map(p => ({
        ...p,
        sessoes_treino: p.sessoes_treino.map(s => ({ ...s, slots: s.slots.map(v => ({ ...v, opcoes: [{ id: "opcao-nova", exercicio_id: novo.id }] })) })),
      })),
    }
    const antiga = await openDb(nomeDoBanco())
    await createIdbAdapter(antiga).backup.substituirTudo(comNovo)
    expect(await createIdbAdapter(antiga).exercicios.buscar(novo.id)).toBeNull()

    const db = await reabrir(antiga, bancoNovo)
    const adapter = createIdbAdapter(db)
    expect(await adapter.exercicios.buscar(novo.id)).toEqual(novo)
    expect(await adapter.planos.buscar(comNovo.planos[0].id as PlanoId)).toEqual(comNovo.planos[0])
  })
})

describe("falha na gravação", () => {
  const falhas = {
    "put que lança na hora": () => { throw new DOMException("sem espaço", "QuotaExceededError") },
    "transação abortada no meio": function (this: IDBObjectStore, valor: unknown) {
      const pedido = this.add({ ...(valor as Exercicio), id: "temporario" })
      this.transaction.abort()
      return pedido
    },
  }

  describe.each(Object.entries(falhas))("%s", (_, falha) => {
    it("com a store preenchida, abre com o que tem, registra o erro e tenta na próxima", async () => {
      const antiga = await openDb(nomeDoBanco(), bancoAntigo)
      const erro = vi.spyOn(console, "error").mockImplementation(() => undefined)
      const original = IDBObjectStore.prototype.put
      let gravacoes = 0
      // A primeira gravação passa e a segunda falha: nada pode ficar pela metade.
      vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, valor) {
        return ++gravacoes === 1 ? original.call(this, valor) : falha.call(this, valor)
      })
      const db = await reabrir(antiga)
      expect(await exerciciosDe(db)).toEqual(ordenar(bancoAntigo))
      expect(erro).toHaveBeenCalledTimes(1)

      vi.restoreAllMocks()
      expect(await exerciciosDe(await reabrir(db))).toEqual(ordenar(BANCO_EXERCICIOS))
    })

    it("na primeira abertura, continua sendo erro", async () => {
      vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, valor) {
        return falha.call(this, valor)
      })
      await expect(openDb(nomeDoBanco())).rejects.toThrow()
    })
  })
})
