// Sessão de treino sem nenhum exercício (ADR-0030): em casa sem equipamento, um dia
// pedido pode ficar vazio. Ela continua no Plano, mas não é treino planejado: não
// entra na contagem de treinos nem fica pendente.

import type { SessaoTreino } from "@/types"

export function temExercicios(sessao: SessaoTreino | null | undefined): sessao is SessaoTreino {
  return !!sessao && sessao.slots.length > 0
}
