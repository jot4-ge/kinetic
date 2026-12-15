// Cartão do usuário no pé da navegação lateral (PC): nome e sequência de dias
// seguidos (a mesma regra do painel da Hoje, painel-core.sequenciaDeDias).
//
// Relê ao trocar de tela (`chave`), para a sequência acompanhar o que foi
// registrado na Hoje sem o shell precisar ouvir cada gravação.

import { useEffect, useState } from "react"
import { Icone } from "@/ui"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { formatarSequencia, sequenciaDeDias } from "@/features/hoje/painel-core"
import { formatarISODate } from "@/utils/data"
import type { ISODate } from "@/types"

export function CartaoUsuario({ chave }: { chave: string }) {
  const persistencia = usePersistencia()
  const [dados, setDados] = useState<{ nome: string; sequencia: number } | null>(null)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const [usuario, planos] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
      ])
      if (!usuario) return
      const hoje = formatarISODate(new Date())
      const inicio = planos.reduce<ISODate>((min, p) => (p.vigencia.inicio < min ? p.vigencia.inicio : min), hoje)
      const registros = await persistencia.registros.listarPorPeriodo(ID_USUARIO_LOCAL, inicio, hoje)
      if (!ativo) return
      setDados({ nome: usuario.nome, sequencia: sequenciaDeDias(hoje, registros, planos) })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia, chave])

  if (!dados) return null
  return (
    <div className="cartao-usuario">
      <span className="cartao-usuario__avatar" aria-hidden="true">
        <Icone nome="perfil" tamanho={20} />
      </span>
      <span className="cartao-usuario__texto">
        <span className="ui-corpo-ui">{dados.nome}</span>
        <span className="ui-meta cartao-usuario__sequencia">{formatarSequencia(dados.sequencia)}</span>
      </span>
    </div>
  )
}
