---
slug: revisao-macros-banco
title: Revisar macros estimados do Banco de Opções (refeicoes.ts)
labels: [needs-info]
---

Os macros de todas as OpcaoDeRefeicao em `src/banco-opcoes/refeicoes.ts` foram calculados a partir da tabela TACO 4ª edição durante a migração do legado. O legado armazenava apenas um total de kcal aproximado por cartão de refeição — os valores de proteína, carboidrato e gordura foram derivados das listas de ingredientes e são estimativas.

**O que revisar:** para cada OpcaoDeRefeicao em REFEICOES_CEDO, REFEICOES_TARDE e REFEICOES_SABADO, validar `kcal`, `proteina_g`, `carboidrato_g` e `gordura_g` contra pesagens reais ou fontes primárias dos ingredientes.

**Impacto enquanto não revisado:** os macros do Plano (meta vs. real no Registro de Aderência) podem divergir sistematicamente; usuário pode observar aderência aparente sem atingir as metas reais.

**Escopo:** apenas `src/banco-opcoes/refeicoes.ts` — exercícios não têm macros.

## Achados da medição do Motor com fator de porção (feat/motor-porcoes)

Medição sobre uma grade de 9.600 Perfis de dia fictícios (5 pesos × 3 alturas × 4 idades × 2 sexos × 5 níveis de atividade × 4 objetivos), antes e depois do fator de porção (ADR-0011 revisado). O fator fecha as **kcal**; não corrige a **composição**, que é curadoria do Banco e fica aqui. Fora do escopo do Motor: o piso de gordura de 0,8 g/kg continua fora desta fase.

**Proteína passa muito da meta.** Casos com proteína acima de 120% da meta: 45% antes → **62%** depois (a medição de design, sem a Refeição Livre fixa, dava 63%). O Banco é rico em proteína; escalar porções para cima aumenta o excesso. No harness de Bulk (76 kg), seguir todo o cardápio da quarta dá 299 g contra meta de 137 g (218%). Mediana de proteína (soma − meta): +24 g antes → +53 g depois; abaixo da meta em 38% → 18% dos casos.

**Gordura fica abaixo do piso, e a escala quase não ajuda.** Abaixo da meta em 95% → 88% dos casos. Mediana (soma − meta): −29 g antes → −23 g depois. Por objetivo, depois: Cutting −30 g (sem melhora), Manutenção e Recomposição −22 g, Bulk −19 g. Em Cutting o fator quase não sobe (as metas de kcal são baixas), então a gordura segue −30 g.

**Carboidrato** melhora por tabela: mediana −45 g → −6 g (abaixo da meta em 62% → 52%).

**O que revisar no Banco além dos macros por opção** (já descrito acima):
- adicionar opções com mais gordura (ou revisar as existentes) para aproximar de 0,8 g/kg, sobretudo em Cutting;
- rever a proporção de proteína por slot: hoje o Banco entrega, sozinho, proteína acima do alvo de Bulk e de Manutenção;
- a kcal declarada diverge de 4P+4C+9G em 10 opções (até ~30 kcal), por exemplo `shake-proteico` (390 declarado, 416 calculado) e `iogurte-whey-frutas` (324 declarado, 354 calculado).

Relacionado: `docs/adr/0011-parametros-operacionais-motor-geracao.md` (seção "Seleção de Opções e fator de porção").

