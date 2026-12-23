# O Motor desempata por macros dentro de uma faixa de kcal

> Status: proposta (vira "aceita" no PR, com a aprovação). Revisa o critério de escolha e o desempate do [ADR-0011](0011-parametros-operacionais-motor-geracao.md); mantém o fator de porção, seus limites e a tolerância de ±3%. Respeita o [ADR-0005](0005-motor-deterministico-sem-ia.md) (determinístico, sem IA) e o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Planos existentes não mudam).

O Motor escolhia a combinação de Opções só pelo menor desvio de kcal, e a composição saía como efeito colateral. Numa grade de 9.600 casos fictícios, 43% dos cardápios de Cutting ficavam abaixo de 95% da meta de proteína. Havia escolha: em pelo menos 95% dos casos de cada objetivo, duas ou mais combinações ficam a até 1% de kcal da melhor, e no Cutting a proteína delas varia 65 g na mediana. Dos casos de Cutting abaixo da meta de proteína, 64% tinham uma combinação melhor dentro de ±3% de kcal; os outros 36% são limite do Banco.

**Decisão.** Por Perfil de dia, com a meta de kcal arredondada (a que o Plano guarda) e o fator de cada combinação calculado como no ADR-0011:

1. **Faixa de kcal.** Seja `melhor` o menor `|soma − meta|`. Concorrem as combinações com `|soma − meta| ≤ max(1% da meta, melhor)`. Se nenhuma chega a 1%, só as de menor desvio concorrem.
2. **Nenhum déficit novo.** O critério não pode introduzir déficit: nos objetivos sem déficit (todos menos Cutting), uma combinação abaixo da meta só concorre se faltar no máximo `melhor`.
3. **Refeição Livre decidida pela kcal.** Só concorrem as combinações com as mesmas Opções não escaláveis da escolha feita só por kcal. Os macros da Refeição Livre são um valor estimado para algo que o usuário decide na hora; deixar a gordura estimada dela (40 g) guiar a escolha a faria aparecer mais (de 59% para 66% dos fins de semana) sem nenhum ganho real. Custo aceito: cerca de 1 ponto na proteína.
4. **Piso de proteína.** Ficam as combinações que alcançam 95% da meta de proteína; se nenhuma alcança, as que chegam mais perto.
5. **Menor falta ponderada de macros**, em kcal: `4·faltaP + 4·faltaC + 2·9·faltaG`, com `falta = max(0, meta − soma)`. A sobra não conta: com a kcal fechada, ela já aparece como falta de outro macro.
6. **Desempate fixo:** menor `|fator − 1|`, menor `|soma − meta|`, ordem de declaração no Banco.

Toda comparação usa inteiros (kcal, gramas, fator em passos de 0,05). A versão anterior comparava `|f − 1|` em ponto flutuante, e 0,9 vencia 1,1 por ruído de arredondamento.

Parâmetros em `src/motor-geracao/escolha-macros.ts`: `FAIXA_KCAL_PCT`, `PISO_PROTEINA_PCT` e `PESOS_FALTA`. O desvio de macros não é gravado: deriva-se das Opções e das metas do Plano. O schema não muda.

**Medição** (Motor anterior → Motor novo, na mesma grade; mediana de soma − meta para os gramas):

| | Cutting | Manutenção | Bulk | Recomposição |
|---|---|---|---|---|
| Proteína abaixo de 95% da meta | 43,0% → 19,9% | 15,5% → 4,4% | 4,2% → 0,5% | 24,3% → 9,6% |
| Proteína acima de 120% da meta | 25% → 16% | 55% → 48% | 79% → 73% | 42% → 36% |
| Proteína, mediana | 0 → +2 g | +37 → +28 g | +70 → +59 g | +23 → +17 g |
| Gordura abaixo do piso | 81% → 77% | 54% → 46% | 41% → 28% | 54% → 48% |
| Gordura abaixo de 75% do piso | 54% → 48% | 27% → 15% | 16% → 5% | 27% → 20% |
| Desvio de kcal, mediana | 1 → 11 | 1 → 12 | 1 → 14 | 1 → 12 |
| Fora de ±3% da meta | 3,9% (igual) | 3,7% (igual) | 10,1% (igual) | 3,7% (igual) |

**Alternativas descartadas.** Números do Cutting; a decisão acima é a alternativa D, híbrida de A e C.

- **A. Só a faixa de kcal e a distância ponderada (3:1:2), sem piso.** Proteína abaixo de 95% em 31%. Protege um pouco mais a gordura (43% abaixo de 75% do piso), mas a proteína é a prioridade no déficit. Faixas de ±2% e ±3% rendem pouco pelo dobro ou triplo do desvio de kcal.
- **B. Custo único ponderado (kcal + macros).** Troca kcal por macros sem limite: com peso 3 para a kcal, 6,5% dos casos saem de ±3% (3,9% hoje); com peso 1, 55%. A faixa dá a garantia por construção.
- **C. Piso duro em 100% da proteína, depois gordura.** Não reduz os casos abaixo de 95% (18%, igual a D sem a regra da Refeição Livre) e sacrifica gordura por poucos gramas de proteína (53% abaixo de 75% do piso).

A distância relativa (`|g − meta| ÷ meta`) também foi descartada: a meta de carboidrato chega a zero em Cutting pesado e sedentário.

**Consequências.**

- **Custo conhecido, terça do Cutting.** A gordura abaixo de 75% do piso sobe de 38% para 50% dos casos: o cardápio anterior comprava gordura com falta de proteína (65% abaixo de 95% da meta; agora 17%). A solução é a curadoria do Banco, em fase própria: opções com gordura e pouco carboidrato em lanche e ceia e, para o Bulk, opções ricas em carboidrato e pouco proteína.
- O excesso de proteína do Bulk cai pouco: é limite do Banco.
- **Banco reduzido (restrições, RF23).** O critério vale igual com menos Opções, desde que toda Refeição tenha ao menos uma; quando os macros não são alcançáveis, vence a combinação que chega mais perto. Com uma Refeição vazia, o Motor devolve o cardápio sem escolher nem escalar, como antes: quem filtrar o Banco precisa resolver isso primeiro.
- Planos existentes não mudam. Só Planos novos usam o critério; cerca de 68% dos cardápios novos diferem dos que o Motor anterior geraria.
- **Nutricionista.** O piso de 95% e os pesos são escolha de produto e precisam de revisão de nutricionista antes do uso por terceiros.
