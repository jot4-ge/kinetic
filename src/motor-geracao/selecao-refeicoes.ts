import type { PerfilDeRefeicao, DiaDaSemana, OpcaoDeRefeicao } from "@/types"
import { aplicarEscolha, escolherOpcoes } from "./escala-porcao"
import type { AlvoDoDia } from "./escolha-macros"

// Seleção de Opções + fator de porção por Perfil de Dia: ver escala-porcao.ts
// (ADR-0011) e escolha-macros.ts (ADR-0027). Aqui ficam a resolução do perfil do
// dia e a montagem dos perfis do Plano.

// Returns the PerfilDeRefeicao that covers the given day, or undefined if no
// profile covers it. The UI calls this to resolve which meals to display today.
export function resolverPerfilDia(
  perfis: readonly PerfilDeRefeicao[],
  dia: DiaDaSemana,
): PerfilDeRefeicao | undefined {
  return perfis.find(p => (p.dias as readonly string[]).includes(dia))
}

// Monta os perfis_refeicao do Plano. Todos têm a mesma meta do dia, cada um com o
// seu fator de porção (ADR-0011). Perfis com as mesmas Opções, na mesma ordem (dias
// que só mudam de horário), têm a mesma escolha: ela é calculada uma vez. A ordem
// entra na chave porque é o último desempate (ADR-0027).
export function montarPerfisRefeicao(
  perfis_template: readonly PerfilDeRefeicao[],
  alvo: AlvoDoDia,
): readonly PerfilDeRefeicao[] {
  const escolhas = new Map<string, readonly OpcaoDeRefeicao[] | null>()
  return perfis_template.map(({ dias, refeicoes }) => {
    const chave = JSON.stringify(refeicoes.map(r => r.opcoes))
    let escolha = escolhas.get(chave)
    if (escolha === undefined) {
      escolha = escolherOpcoes(refeicoes, alvo)
      escolhas.set(chave, escolha)
    }
    return { dias, refeicoes: aplicarEscolha(refeicoes, escolha) }
  })
}
