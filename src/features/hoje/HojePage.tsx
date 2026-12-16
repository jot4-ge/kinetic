// Tela "hoje" — o caso particular do dia em que a data é a de hoje (ADR-0015).
// Aqui só se RESOLVE o contexto: o Plano Ativo (buscarAtivo, caminho rápido), o
// Registro de hoje (buscarPorData) e, para a semana e a sequência do painel, os
// Planos e os Registros desde o início do primeiro Plano. A tela em si é
// HojeTela (identidade v2, fase 3 da remodelagem, ADR-0022); dias passados
// seguem no editor antigo (RegistroDoDia, via DiaPage).

import { useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { formatarISODate } from "@/utils/data"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import type { Exercicio, ISODate, Plano, PlanoAtivo, RegistroDeAderencia } from "@/types"
import { HojeTela } from "./HojeTela"

interface EstadoCarregado {
  plano: PlanoAtivo
  data: ISODate
  registro: RegistroDeAderencia | null
  registrosAnteriores: RegistroDeAderencia[]
  planos: Plano[]
  exercicios: Map<string, Exercicio>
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
      const [registro, planos, exercicios] = await Promise.all([
        persistencia.registros.buscarPorData(ID_USUARIO_LOCAL, data),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.exercicios.listarTodos(),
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
      })
      setCarregando(false)
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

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
    />
  )
}
