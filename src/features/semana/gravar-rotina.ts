// Gravação da Rotina de treino (ADR-0021) — comum à Semana e ao Perfil (fase
// 6a). A Rotina mora no Usuario (rotina_treino); gravar é salvar o Usuario com
// ela. Devolve o Usuario gravado, para a tela atualizar o próprio estado.

import type { UsuarioRepositorio } from "@/persistencia/contratos"
import type { RotinaDeTreino, Usuario } from "@/types"

export async function gravarRotina(
  usuarios: Pick<UsuarioRepositorio, "salvar">,
  usuario: Usuario,
  rotina: RotinaDeTreino,
): Promise<Usuario> {
  const atualizado: Usuario = { ...usuario, rotina_treino: rotina }
  await usuarios.salvar(atualizado)
  return atualizado
}
