// Leva o Banco de exercícios do app ao store `exercicios` (ADR-0031): adiciona por
// id o que falta e corrige só o nome do que já existe. Séries, repetições e grupos
// de um id gravado nunca mudam, porque os Planos antigos leem a prescrição daqui.
// Não apaga nada, não toca em id fora do Banco e não abre nenhum outro store.

import type { Exercicio } from "@/types"
import type { RotinaIDB } from "./db"

export async function sincronizarExercicios(db: RotinaIDB, banco: readonly Exercicio[]): Promise<void> {
  try {
    await gravarDiferenca(db, banco)
  } catch (erro) {
    // Sem nenhum exercício o app não tem o que mostrar: a primeira abertura falha.
    // Com o store já preenchido, abre com o que tem e tenta na próxima abertura.
    if ((await db.count("exercicios")) === 0) throw erro
    console.error("Falha ao sincronizar o Banco de exercícios:", erro)
  }
}

// Leitura e gravação na mesma transação: duas abas abrindo juntas entram em fila, e
// a segunda não encontra diferença. Qualquer erro desfaz a gravação inteira.
async function gravarDiferenca(db: RotinaIDB, banco: readonly Exercicio[]): Promise<void> {
  const tx = db.transaction("exercicios", "readwrite")
  // O erro que importa é o do pedido; sem isto, o abort viraria rejeição sem tratamento.
  tx.done.catch(() => undefined)
  try {
    const gravados = new Map((await tx.store.getAll()).map(e => [e.id, e]))
    const pedidos: Promise<unknown>[] = []
    for (const exercicio of banco) {
      const gravado = gravados.get(exercicio.id)
      if (gravado?.nome === exercicio.nome) continue
      const pedido = tx.store.put(gravado ? { ...gravado, nome: exercicio.nome } : exercicio)
      pedido.catch(() => undefined)
      pedidos.push(pedido)
    }
    await Promise.all(pedidos)
    await tx.done
  } catch (erro) {
    try {
      tx.abort()
    } catch {
      // já abortada pelo próprio IndexedDB
    }
    await tx.done.catch(() => undefined)
    throw erro
  }
}
