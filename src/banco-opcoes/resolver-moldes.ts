import type { OpcaoDeRefeicao, PerfilDeRefeicao } from "@/types"
import { BANCO_REFEICOES } from "./banco-refeicoes"
import type { EntradaDoBanco } from "./banco-refeicoes"
import type { Molde, OpcaoDoSlot } from "./moldes"

// Junta Moldes e Banco nos Perfis de Dia que o Motor usa, com todas as Opções
// candidatas de cada Refeição (ADR-0028). Função pura. Só saem os campos do
// domínio: `tipo` e `tipos` não chegam ao Plano.
export function resolverMoldes(
  moldes: readonly Molde[],
  banco: readonly EntradaDoBanco[] = BANCO_REFEICOES,
): readonly PerfilDeRefeicao[] {
  const porId = new Map(banco.map(({ opcao }) => [opcao.id, opcao]))

  const resolver = (citada: OpcaoDoSlot, onde: string): OpcaoDeRefeicao => {
    const id = typeof citada === "string" ? citada : citada.id
    const opcao = porId.get(id)
    if (!opcao) throw new Error(`Opção "${id}" (${onde}) não existe no Banco de refeições.`)
    return typeof citada === "string" ? opcao : { ...opcao, descricao: citada.descricao }
  }

  return moldes.map(molde => ({
    dias: molde.dias,
    refeicoes: molde.slots.map(slot => ({
      id:      slot.id,
      nome:    slot.nome,
      horario: slot.horario,
      opcoes:  slot.opcoes.map(o => resolver(o, `${molde.id}/${slot.id}`)),
    })),
  }))
}
