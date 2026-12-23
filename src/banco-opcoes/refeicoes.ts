// Perfis de Dia padrão, já com as Opções do Banco: os Moldes padrão resolvidos
// (ADR-0028). Os dados estão em moldes.ts (quando) e banco-refeicoes.ts (o quê).

import type { PerfilDeRefeicao, Refeicao } from "@/types"
import { MOLDES_PADRAO } from "./moldes"
import { resolverMoldes } from "./resolver-moldes"

export const PERFIS_REFEICAO_PADRAO: readonly PerfilDeRefeicao[] = resolverMoldes(MOLDES_PADRAO)

export const REFEICOES_CEDO: readonly Refeicao[] = PERFIS_REFEICAO_PADRAO[0].refeicoes
