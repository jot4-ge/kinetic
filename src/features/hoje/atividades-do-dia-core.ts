// Atividades do dia (ADR-0024) — adaptador de leitura, puro, sem React nem
// persistência. Junta as Atividades livres do dia (ADR-0023) com o jiu-jítsu
// de Registros antigos (jj_realizado = true, gravado antes da fase 4), que
// passa a aparecer como um item virtual: sem horário, sem duração, no fim da
// lista, nem editável nem apagável. Não grava nada: o campo antigo só é lido.
//
// Escopo desta fase: /dia/:data. O Diário (fase do Perfil) reaproveita.

import type { AtividadeLivre, ISODate, RegistroDeAderencia } from "@/types"
import { ordenarAtividades } from "@/features/semana/atividade-livre-core"

export const ROTULO_JJ_ANTERIOR = "Jiu-jítsu · registro anterior"

export type AtividadeDoDia =
  | { readonly tipo: "livre"; readonly atividade: AtividadeLivre }
  | { readonly tipo: "jj-anterior"; readonly data: ISODate }

// As Atividades livres de `data`, por horário, e por último o jiu-jítsu do
// Registro antigo — a menos que o dia já tenha uma Atividade livre de
// Jiu-jítsu (o mesmo treino, registrado de novo): aí só ela aparece.
export function atividadesDoDia(
  data: ISODate,
  atividades: readonly AtividadeLivre[],
  registro: RegistroDeAderencia | null,
): AtividadeDoDia[] {
  const livres = ordenarAtividades(atividades.filter((a) => a.data === data))
  const itens: AtividadeDoDia[] = livres.map((atividade) => ({ tipo: "livre", atividade }))
  const jjAntigo = registro !== null && registro.data === data && registro.jj_realizado === true
  const jjLivre = livres.some((a) => a.atividade.tipo === "JiuJitsu")
  if (jjAntigo && !jjLivre) itens.push({ tipo: "jj-anterior", data })
  return itens
}
