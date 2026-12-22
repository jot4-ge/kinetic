// Avatar do Hero (Hoje, Semana, Progresso): leva ao Perfil. Mostra as
// iniciais do nome (perfil-core, iniciais: ignora de/da/dos) ou, sem nome, o
// ícone de perfil. O nome acessível é sempre "Perfil": é o destino que conta.
// O Perfil não tem avatar (seria um link para a própria tela).

import { Link } from "react-router-dom"
import { Icone } from "@/ui"
import { iniciais } from "@/features/perfil/perfil-core"

export interface AvatarPerfilProps {
  /** Nome do Usuario; ausente ou vazio mostra o ícone. */
  nome?: string | null
}

export function AvatarPerfil({ nome }: AvatarPerfilProps) {
  const letras = nome ? iniciais(nome) : null
  return (
    <Link to="/perfil" className="avatar-perfil" aria-label="Perfil">
      {letras ? (
        <span className="avatar-perfil__iniciais" aria-hidden="true">
          {letras}
        </span>
      ) : (
        <Icone nome="perfil" tamanho={22} />
      )}
    </Link>
  )
}
