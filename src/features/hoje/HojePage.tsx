// Tela "hoje" — o caso particular do dia em que a data é a de hoje (ADR-0015).
// Aqui só se RESOLVE o contexto: o Plano Ativo (buscarAtivo, caminho rápido), o
// Registro de hoje (buscarPorData) e, para a semana e a sequência do painel, os
// Planos e os Registros desde o início do primeiro Plano. A tela em si é
// HojeTela (identidade v2, fase 3 da remodelagem, ADR-0022). As Atividades
// livres do dia (ADR-0023) aparecem em "O dia"; tocar numa abre o painel.

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { formatarISODate } from "@/utils/data"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import type {
  AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, PlanoAtivo, RegistroDeAderencia,
} from "@/types"
import { HojeTela } from "./HojeTela"

interface EstadoCarregado {
  plano: PlanoAtivo
  data: ISODate
  registro: RegistroDeAderencia | null
  registrosAnteriores: RegistroDeAderencia[]
  planos: Plano[]
  exercicios: Map<string, Exercicio>
  atividades: AtividadeLivre[]
  nomeUsuario: string | null
}

export function HojePage() {
  const persistencia = usePersistencia()

  const [carregando, setCarregando] = useState(true)
  const [semPlano, setSemPlano] = useState(false)
  const [estado, setEstado] = useState<EstadoCarregado | null>(null)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const plano = await persistencia.planos.buscarAtivo(ID_USUARIO_LOCAL)
      if (!ativo) return
      if (!plano) {
        setSemPlano(true)
        setCarregando(false)
        return
      }
      const data = formatarISODate(new Date())
      const [registro, planos, exercicios, atividades, usuario] = await Promise.all([
        persistencia.registros.buscarPorData(ID_USUARIO_LOCAL, data),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.exercicios.listarTodos(),
        persistencia.atividades.listarPorPeriodo(ID_USUARIO_LOCAL, data, data),
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
      ])
      // A sequência pode atravessar Planos: lê desde o começo do primeiro.
      const inicio = planos.reduce<ISODate>(
        (min, p) => (p.vigencia.inicio < min ? p.vigencia.inicio : min),
        plano.vigencia.inicio,
      )
      const registrosAnteriores = await persistencia.registros.listarPorPeriodo(ID_USUARIO_LOCAL, inicio, data)
      if (!ativo) return

      setEstado({
        plano,
        data,
        registro,
        registrosAnteriores: registrosAnteriores.filter((r) => r.data !== data),
        planos,
        exercicios: new Map(exercicios.map((e) => [e.id as string, e])),
        atividades,
        nomeUsuario: usuario?.nome ?? null,
      })
      setCarregando(false)
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  // Editar pode mudar o dia da atividade: ela some de hoje se sair daqui.
  const salvarAtividade = useCallback(
    async (atividade: AtividadeLivre) => {
      await persistencia.atividades.salvar(atividade)
      setEstado((e) => e && {
        ...e,
        atividades: [...e.atividades.filter((a) => a.id !== atividade.id), ...(atividade.data === e.data ? [atividade] : [])],
      })
    },
    [persistencia],
  )

  const removerAtividade = useCallback(
    async (id: AtividadeLivreId) => {
      await persistencia.atividades.remover(id)
      setEstado((e) => e && { ...e, atividades: e.atividades.filter((a) => a.id !== id) })
    },
    [persistencia],
  )

  if (carregando) return null
  if (semPlano) return <Navigate to="/onboarding" replace />
  if (!estado) return null

  return (
    <HojeTela
      data={estado.data}
      plano={estado.plano}
      registroExistente={estado.registro}
      registrosAnteriores={estado.registrosAnteriores}
      planos={estado.planos}
      exercicios={estado.exercicios}
      atividades={estado.atividades}
      nomeUsuario={estado.nomeUsuario}
      onSalvarAtividade={salvarAtividade}
      onRemoverAtividade={removerAtividade}
    />
  )
}
