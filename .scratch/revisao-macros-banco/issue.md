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


## Curadoria aplicada (branch chore/curadoria-banco, dez/2026)

Diagnóstico e proposta só de leitura, depois aplicação **apenas do conjunto aprovado**: N1, N2, N3, T2, A2–A5. Ficaram de fora, por decisão de produto: T1 (frango 120 g), T3 (shake com amendoim), T4 (lanche sem whey), A1 (arroz, feijão e ovos), A7 (jantar+ceia com ovos) e qualquer mudança na estrutura da TERCA (é rotina pessoal; fica para o onboarding).

**Mudanças em `src/banco-opcoes/refeicoes.ts`:**
- **N1** — `kcal = 4P + 4C + 9G` em toda opção (17 de 18 opções distintas divergiam, até +30 kcal em `iogurte-whey-frutas`). É a mesma conta da meta (`calcularMacros`). Teste garante.
- **N2** — Refeição Livre: C 110 → 105, kcal mantida em 900 (a descrição promete "abaixo de 1000").
- **N3** — café do FIM_DE_SEMANA: id `aveia-whey-fruta` (408 kcal, 55 g de aveia) → `mingau-aveia-whey-fruta`, o mesmo da TERCA/SEXTA; `aveia-whey-fruta` ficava com dois valores no Banco.
- **T2** — `arroz-feijao-carne`: + 10 ml de azeite na salada → 566 kcal / 44 P / 57 C / 18 G.
- **A2** — lanche TERCA/SEXTA: `sanduiche-pasta-amendoim` 495 / 17 / 64 / 19.
- **A3** — café TERCA/SEXTA: `pao-ovos-cafe-com-leite` 706 / 39 / 70 / 30.
- **A4** — ceia TERCA/SEXTA: `vitamina-banana-amendoim` 442 / 16 / 54 / 18.
- **A5** — almoço/jantar TERCA/SEXTA: `prato-reforcado-carne` 666 / 48 / 78 / 18.
- **`restricoes`** (novo, opcional, aditivo no schema): o que cada opção contém, entre `lactose`, `gluten`, `oleaginosas` (inclui amendoim), `ovo`, `carne` (inclui frango), `suplemento`. Whey conta como `suplemento` e `lactose`. Marcado em todas as opções; a Refeição Livre tem `[]`. Só dado: o Motor não filtra.

**Medição antes/depois** na grade de 9.600 casos recriada (55/65/76/90/105 kg × 160/172/185 cm × 20/30/40/55 anos × M/F × 5 níveis de atividade × 4 objetivos, Motor real). A grade da medição anterior não foi reproduzida exatamente: a linha "antes" aqui difere dos números acima (ex.: 79,5% dentro de ±3% contra 64%).

| | Antes | Depois |
|---|---|---|
| Dentro de ±3% da meta | 79,5% | 94,6% |
| Bate o limite de porção | 31,5% | 15,9% |
| Proteína: mediana / p90 (soma − meta) | +64 / +135 g | +31 / +107 g |
| Proteína > 120% da meta | 72,9% | 50,2% |
| Gordura: mediana / p90 | −21 / +7 g | −5 / +27 g |
| Gordura abaixo do piso | 83,8% | 57,5% |
| Déficit mediano de quem fica abaixo do piso | −25 g (57% do piso) | −17 g (72% do piso) |
| **Cutting: proteína mediana** | +25 g (115%), 26% abaixo da meta | **0 g (100%), 50% abaixo da meta** |
| Cutting: gordura mediana | −28 g, 93% abaixo do piso | −17 g, 81% abaixo do piso |
| Bulk: proteína mediana | +106 g | +70 g |
| Limite de porção por objetivo (Cut / Man / Bulk / Rec) | 18 / 31 / 45 / 31% | 14 / 13 / 23 / 13% |
| TERCA dentro de ±3% (limite) | 53,7% (60%) | 96,1% (16%) |
| SEXTA | 81,7% (29%) | 99,0% (12%) |
| Metas > 3.000 kcal dentro de ±3% | 28% | 76% |
| Metas < 1.500 kcal dentro de ±3% | 80% | 64% (o N1 sobe o piso do CEDO) |

Cobertura com escala depois: CEDO 1.538–3.933 kcal, TERCA 1.119–3.464 (180 combinações), SEXTA 1.377–4.017 (180), FIM_DE_SEMANA 1.356–3.053.

No harness (76 kg, Bulk, meta 3.357), terça e sexta passam a fechar a meta; só o fim de semana fica fora (3.053, −9%).

**O que continua aberto** (ver `docs/ideias.md`):
- O Motor escolhe a combinação só pela kcal. Por isso o Banco não consegue tirar o excesso de proteína do Bulk sem empurrar o Cutting para baixo da meta. Direção candidata: desempatar por distância de macros do objetivo (fase futura, com ADR).
- Perfis de dia e whey em quase toda refeição pequena são suposições da rotina original; devem dar lugar a cardápio gerado de restrições, preferências e rotina no onboarding.
- Revisão de nutricionista antes de uso por terceiros (macros, piso de gordura, proteína em pesos extremos, restrições marcadas, menores).
- Gordura segue abaixo do piso em 57% dos casos, sobretudo no Cutting e no CEDO (mediana −14 g).
- Metas abaixo de 1.500 kcal no CEDO: o piso com fator 0,7 é 1.538.
