// Eras (/eras) — carga dos dados; a tela está em ErasTela.tsx (fase 6b,
// ADR-0025). Substitui a antiga /historico (que agora redireciona para cá).
//
// Leituras: Usuario e Planos; e, para os dias registrados de cada era, os
// Registros de cada Plano (listarPorPlano, uma leitura por era). Só leitura.

import { useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { numerarEras, ordenarPlanosRecentesPrimeiro, type Era } from "@/features/historico/historico-core"
import { formatarISODate } from "@/utils/data"
import type { ISODate, Plano } from "@/types"
import { ErasTela } from "./ErasTela"

interface Estado {
  hoje: ISODate
  planos: readonly Plano[]
  eras: readonly Era[]
}

export function ErasPage() {
  const persistencia = usePersistencia()
  const [estado, setEstado] = useState<Estado | null>(null)
  const [semUsuario, setSemUsuario] = useState(false)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const [usuario, planos] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
      ])
      if (!ativo) return
      if (!usuario) {
        setSemUsuario(true)
        return
      }
      const ordenados = ordenarPlanosRecentesPrimeiro(planos)
      const contagens = await Promise.all(
        ordenados.map(async (p) => [p.id, (await persistencia.registros.listarPorPlano(p.id)).length] as const),
      )
      if (!ativo) return
      const dias = new Map(contagens)
      setEstado({
        hoje: formatarISODate(new Date()),
        planos,
        eras: numerarEras(ordenados, (p) => dias.get(p.id) ?? 0),
      })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  if (semUsuario) return <Navigate to="/onboarding" replace />
  if (!estado) return null
  return <ErasTela {...estado} />
}
