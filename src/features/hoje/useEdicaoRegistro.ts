// Edição do Registro de Aderência de um dia — o estado e a gravação que o editor
// antigo (RegistroDoDia, usado em /dia/:data) e a tela Hoje compartilham.
//
// Recebe o Registro já existente (ou null) e devolve o Registro corrente e
// `aplicar`, que roda um reducer puro de hoje-core, carimba editado_em
// (ADR-0008/0015) e faz o upsert pela Camada de Persistência.

import { useRef, useState } from "react"
import { usePersistencia } from "@/providers/persistencia-context"
import type { Plano, RegistroDeAderencia, RegistroId, ISODate } from "@/types"
import { carimbarEdicao, resolverRegistroDoDia } from "./hoje-core"

export function useEdicaoRegistro({
  data,
  plano,
  registroExistente,
  retroativo,
}: {
  data: ISODate
  plano: Plano
  registroExistente: RegistroDeAderencia | null
  /** Escrita num dia que não é hoje: carimba editado_em já na primeira gravação. */
  retroativo: boolean
}) {
  const persistencia = usePersistencia()

  const [registro, setRegistro] = useState<RegistroDeAderencia>(() =>
    resolverRegistroDoDia(registroExistente, {
      id: crypto.randomUUID() as string as RegistroId,
      usuario_id: plano.usuario_id,
      plano_id: plano.id,
      data,
      checklist_template: plano.checklist_template,
    }),
  )
  const [erroSalvar, setErroSalvar] = useState<string | null>(null)

  // Refs evitam closures obsoletas em cliques rápidos e garantem que
  // carimbarEdicao (ADR-0008) leia o estado de persistência mais recente.
  const registroRef = useRef<RegistroDeAderencia>(registro)
  const jaPersistidoRef = useRef(registroExistente !== null)

  async function aplicar(reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) {
    const atual = registroRef.current
    const novo = carimbarEdicao(reducer(atual), jaPersistidoRef.current, retroativo, () => new Date())
    registroRef.current = novo
    jaPersistidoRef.current = true
    setRegistro(novo)
    setErroSalvar(null)
    try {
      await persistencia.registros.salvar(novo)
    } catch (erro) {
      console.error("Falha ao salvar o registro:", erro)
      setErroSalvar("Não foi possível salvar. Tente de novo.")
    }
  }

  return { registro, erroSalvar, aplicar }
}
