// Retorno de um segundo nível (/calendario, /dia/:data) para quem o abriu: a
// origem vem do state da navegação (navegacao-core). Fora do segundo nível,
// cai na Semana.

import { useLocation } from "react-router-dom"
import { origemDoEstado, rotuloDoVoltar, voltarDaRota, type Origem } from "./navegacao-core"

export function useVoltar(): { para: string; rotulo: string; origem: Origem | null } {
  const { pathname, state } = useLocation()
  const origem = origemDoEstado(state)
  const para = voltarDaRota(pathname, origem) ?? "/semana"
  return { para, rotulo: rotuloDoVoltar(para), origem }
}
