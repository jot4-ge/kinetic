// Perfil (/perfil) — carga dos dados; a tela (identidade v2, fase 6a da
// remodelagem, ADR-0022) está em PerfilTela.tsx.
//
// Lê o Usuario, os Planos (o ativo e os arquivados, para as Eras e o início
// da jornada) e a pesagem mais recente. Só grava a Rotina de treino (mesmo
// caminho da Semana, gravarRotina), a rotina desejada (ADR-0032) e, via useTheme,
// a preferência de tema.

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { gravarRotina } from "@/features/semana/gravar-rotina"
import { gravarRotinaDesejada } from "@/features/rotina-informada/rotina-informada-core"
import { formatarISODate } from "@/utils/data"
import type { ISODate, Plano, PlanoAtivo, RegistroDePeso, RotinaDesejada, RotinaDeTreino, Usuario } from "@/types"
import { PerfilTela } from "./PerfilTela"

interface Estado {
  hoje: ISODate
  usuario: Usuario
  plano: PlanoAtivo | null
  planos: readonly Plano[]
  pesoRecente: RegistroDePeso | null
}

export function PerfilPage() {
  const persistencia = usePersistencia()
  const [estado, setEstado] = useState<Estado | null>(null)
  const [semUsuario, setSemUsuario] = useState(false)
  // Sobe a cada importação de backup (ADR-0026): relê tudo do banco, sem
  // recarregar a página (o estado da tela, como a mensagem do cartão, fica).
  const [versaoDosDados, setVersaoDosDados] = useState(0)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const [usuario, plano, planos, pesoRecente] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.buscarAtivo(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.pesos.buscarMaisRecente(ID_USUARIO_LOCAL),
      ])
      if (!ativo) return
      if (!usuario) {
        setSemUsuario(true)
        return
      }
      setEstado({ hoje: formatarISODate(new Date()), usuario, plano, planos, pesoRecente })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia, versaoDosDados])

  const salvarRotina = useCallback(
    async (rotina: RotinaDeTreino) => {
      if (!estado) return
      const usuario = await gravarRotina(persistencia.usuarios, estado.usuario, rotina)
      setEstado((e) => e && { ...e, usuario })
    },
    [persistencia, estado],
  )

  const salvarRotinaDesejada = useCallback(
    async (rotina: RotinaDesejada) => {
      if (!estado) return
      const usuario = await gravarRotinaDesejada(persistencia.usuarios, estado.usuario, rotina)
      setEstado((e) => e && { ...e, usuario })
    },
    [persistencia, estado],
  )

  // Sem Usuario ainda (antes do onboarding): o lugar é o onboarding.
  if (semUsuario) return <Navigate to="/onboarding" replace />
  if (!estado) return null

  return (
    <PerfilTela
      {...estado}
      onSalvarRotina={salvarRotina}
      onSalvarRotinaDesejada={salvarRotinaDesejada}
      onImportado={() => setVersaoDosDados((v) => v + 1)}
    />
  )
}
