// Tela Progresso (/progresso) — resolução de contexto e gravação. Carrega o
// Usuário, os Planos, os Registros de Aderência (dois anos: o maior período,
// 1A, e o anterior a ele, para o "+N pts") e todos os pesos. A tela em si é
// ProgressoTela; a lógica, progresso-core e progresso-peso-core (puros).
//
// Só grava peso (ADR-0018: peso nunca recalcula Plano; a sugestão de novo
// Plano leva ao onboarding).

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { formatarISODate } from "@/utils/data"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { somarDias } from "@/features/calendario/calendario-core"
import type { ISODate, Plano, RegistroDeAderencia, RegistroDePeso } from "@/types"
import { diasDoPeriodo } from "./progresso-core"
import { ProgressoTela } from "./ProgressoTela"

// Pesagens: desde sempre (a média móvel olha para trás do início do período).
const DATA_MINIMA = "2000-01-01" as ISODate

interface EstadoCarregado {
  hoje: ISODate
  planos: Plano[]
  registros: RegistroDeAderencia[]
  pesos: RegistroDePeso[]
  pesoBase: number | null
  nomeUsuario: string
}

export function ProgressoPage() {
  const persistencia = usePersistencia()
  const [estado, setEstado] = useState<EstadoCarregado | null>(null)
  const [semPlano, setSemPlano] = useState(false)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const hoje = formatarISODate(new Date())
      const desde = somarDias(hoje, -(2 * diasDoPeriodo("1A") - 1))
      const [usuario, planos, registros, pesos] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.registros.listarPorPeriodo(ID_USUARIO_LOCAL, desde, hoje),
        persistencia.pesos.listarPorPeriodo(ID_USUARIO_LOCAL, DATA_MINIMA, hoje),
      ])
      if (!ativo) return
      if (!usuario || planos.length === 0) {
        setSemPlano(true)
        return
      }
      const temAtivo = planos.some((p) => p.vigencia.status === "ativo")
      setEstado({ hoje, planos, registros, pesos, pesoBase: temAtivo ? usuario.peso_kg : null, nomeUsuario: usuario.nome })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  const salvarPeso = useCallback(
    async (registro: RegistroDePeso) => {
      await persistencia.pesos.salvar(registro)
      setEstado((e) => e && { ...e, pesos: [...e.pesos.filter((p) => p.id !== registro.id), registro] })
    },
    [persistencia],
  )

  if (semPlano) return <Navigate to="/onboarding" replace />
  if (!estado) return null

  return (
    <ProgressoTela
      hoje={estado.hoje}
      planos={estado.planos}
      registros={estado.registros}
      pesos={estado.pesos}
      pesoBase={estado.pesoBase}
      nomeUsuario={estado.nomeUsuario}
      onSalvarPeso={salvarPeso}
    />
  )
}
