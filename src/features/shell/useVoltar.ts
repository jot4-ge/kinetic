// Retorno de um segundo nível (/calendario, /dia/:data, /diario, /eras) para
// quem o abriu: a origem e o retorno vêm do state da navegação
// (navegacao-core, voltarDoEstado). Fora do segundo nível, cai na Semana.

import { useLocation } from "react-router-dom"
import { origemDoEstado, rotuloDoVoltar, voltarDoEstado, type Origem } from "./navegacao-core"

export function useVoltar(): { para: string; state: unknown; rotulo: string; origem: Origem | null } {
  const { pathname, state } = useLocation()
  const voltar = voltarDoEstado(pathname, state) ?? { para: "/semana", state: null }
  return { para: voltar.para, state: voltar.state, rotulo: rotuloDoVoltar(voltar.para), origem: origemDoEstado(state) }
}
