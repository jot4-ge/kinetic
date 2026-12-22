// /historico e /historico/:planoId (fase 6b, ADR-0025): a tela por Plano saiu
// de uso. /historico vai para /eras; /historico/:planoId, para o Diário
// filtrado pela era (?era=). O state segue junto (origem do Voltar).

import { Navigate, useLocation, useParams } from "react-router-dom"

export function RedirecionarHistorico() {
  const { planoId } = useParams()
  const { state } = useLocation()
  const para = planoId ? `/diario?era=${encodeURIComponent(planoId)}` : "/eras"
  return <Navigate to={para} replace state={state} />
}
