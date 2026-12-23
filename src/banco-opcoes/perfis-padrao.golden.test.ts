// Referência congelada dos quatro Perfis de Dia (ADR-0028), gerada antes de
// separar Molde e Banco. Só pode ser refeita na fase 2 (curadoria do Banco), com
// o diff aprovado pelo dono do projeto. Se este teste falhar, o erro está na
// mudança, não na referência.

import { describe, it, expect } from "vitest"
import { PERFIS_REFEICAO_PADRAO } from "@/banco-opcoes"
import referencia from "./perfis-padrao.golden.json"

describe("Perfis de Dia padrão — referência congelada", () => {
  it("mesmos dias, refeições, horários, textos e macros", () => {
    expect(PERFIS_REFEICAO_PADRAO).toEqual(referencia)
  })

  // A ordem das Opções é o último desempate do Motor (ADR-0027). A comparação
  // do texto também pega campo a mais ou fora de ordem.
  it("idênticos também na ordem das Opções e dos campos", () => {
    expect(JSON.stringify(PERFIS_REFEICAO_PADRAO)).toBe(JSON.stringify(referencia))
  })
})
