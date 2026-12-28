# Moldes de refeição separados do Banco de Opções

> Status: aceita (28/12/2026), com as pendências listadas antes do adendo. Revisa o [ADR-0012](0012-refeicoes-por-perfil-de-dia.md) (de onde vêm os Perfis de Dia; o formato gravado no Plano não muda) e responde à questão dos Perfis de Dia que o [ADR-0021](0021-rotina-de-treino-fora-do-plano-imutavel.md) deixou aberta. Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Planos existentes não mudam), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (sem IA), o [ADR-0011](0011-parametros-operacionais-motor-geracao.md) (fator de porção) e o [ADR-0027](0027-motor-desempata-por-macros.md) (critério de escolha).

Os quatro Perfis de Dia (CEDO, TERCA, SEXTA, FIM_DE_SEMANA) vieram da rotina de uma pessoa: aulas à tarde, jiu-jítsu às 17h, Refeição Livre no fim de semana. Estavam escritos num bloco só, que misturava **quantas refeições e quando** com **o que comer**, e presos ao dia da semana. Por isso não acompanham os dias de treino (no Plano padrão, terça tem treino sem pré-treino; sexta e domingo têm pré-treino sem treino) e a mesma Opção aparecia repetida em vários lugares: 43 entradas para 23 Opções.

**Decisão desta fase.**

1. **Banco de refeições** (`BANCO_REFEICOES`): cada Opção uma vez só, com macros, restrições e os tipos de Refeição a que serve (café, lanche, principal, pré-treino, ceia). Sem dia e sem horário. Uma Opção sem tipo só entra quando um Molde a cita pelo id: é o caso da Refeição Livre e do "Jantar + Ceia".
2. **Molde** (`Molde`): os dias a que se aplica e a lista de slots, cada um com id, tipo, nome, horário e as Opções permitidas. O slot pode trocar a descrição de uma Opção, e é assim que os textos da rotina original ("antes do JJ das 17h", "treino em seguida") ficam só nos quatro Moldes padrão (`MOLDES_PADRAO`).
3. **Resolvedor** (`resolverMoldes`): função pura que junta os dois e devolve os Perfis de Dia no formato que o Motor já entendia. Opção citada que não existe no Banco é erro.
4. **O Motor recebe os Moldes como entrada**, com `MOLDES_PADRAO` como padrão. O critério de escolha e o fator de porção não mudam.

**Nenhum resultado muda.** O Molde e os tipos não são gravados no Plano; schema, IndexedDB, backup e telas ficam como estão.

**A prova é uma referência congelada**, gerada pelo código anterior à separação: os quatro Perfis de Dia resolvidos (`perfis-padrao.golden.json`, inclusive a ordem das Opções) e a escolha do Motor em 300 perfis fictícios (`cardapios.golden.json`). Fora do repositório, 3.008 Planos completos foram comparados campo a campo. **As referências só podem ser refeitas na fase 2 (curadoria do Banco), com o diff aprovado pelo dono do projeto.** Antes disso, um teste de referência que falha indica um erro na mudança, não uma referência velha.

**Direção aprovada para as próximas fases** (nada disto está implementado):

1. O app propõe os horários e o Usuário edita.
2. De 3 a 6 refeições por dia, com aviso quando a meta não couber.
3. Refeição Livre não é padrão: o Usuário liga e escolhe o dia e a refeição (ADR-0029).
4. Mudar os dias de treino não muda o cardápio, que fica congelado no Plano; o app oferece um Plano novo.
5. O fator de atividade fica como está até a fase do Motor, com revisão de nutricionista.
6. Suplementos (whey, creatina) só para quem disser que usa. A creatina do checklist não é tratada nesta fase.
7. Até o onboarding novo, os Moldes atuais continuam sendo o padrão.
8. A divisão de treino por dia tem ADR próprio.

**Consequências.**

- A **ordem das Opções no slot faz parte do contrato**: é o último desempate do Motor (ADR-0027).
- Os **ids de Refeição e de Opção são estáveis**: os Registros de Aderência apontam para eles. O mesmo id de Refeição tem o mesmo nome no Plano inteiro, então um Molde com dois lanches precisa de ids diferentes.
- Um Molde novo com outro número de slots ou outros horários não exige mudança no Motor nem no schema do Plano.
- O Banco ainda não cobre as restrições alimentares (RF23): isso é a curadoria da fase 2.

**Rejeitamos** fazer o Motor consultar os slots diretamente (mexe no algoritmo de escolha sem ganho agora), apenas mover os cardápios de arquivo (textos e macros continuariam repetidos) e calcular o Perfil de Dia na leitura, a partir da Rotina de treino (ela é mutável e sem histórico, então mudar um dia de treino mudaria o cardápio e a aderência de dias passados).

**Pendências na aceitação** (28/12/2026):

- **PR 3e, desempenho:** 6 refeições e o pior caso de 512 mil combinações (ADR-0029).
- **Revisão de nutricionista:** os macros das Opções, os marcadores de restrição e os valores não verificados listados em `docs/ideias.md`.

## Adendo (dez/2026, curadoria do Banco): gramas do alimento pronto

> Status: aceita. Aditivo: não muda o formato do Plano, o schema nem o Motor.

**Convenção.** Os gramas das descrições das Opções são do alimento **pronto, como é comido** (arroz cozido, carne grelhada), nunca cru. Os macros seguem a mesma base: a linha da tabela usada é a do alimento já preparado. Quando a tabela não tem a linha do alimento pronto, o valor é marcado como **não verificado** e fica listado em `docs/ideias.md` ("para o nutricionista").

**Carne bovina.** As Opções diziam "Carne bovina (150g)", sem corte nem estado, e o Banco usava 35 g de proteína (23,3 g por 100 g), coerente com carne crua. Passaram a "Carne bovina grelhada" com a linha da TACO 4ª ed. nº 377, *Carne, bovina, patinho, sem gordura, grelhado*: 219 kcal, 35,9 g de proteína, 7,3 g de lipídeos, 0 g de carboidrato por 100 g (a linha nº 376, crua, tem 133 kcal, 21,7 g, 4,5 g). Afeta `arroz-feijao-carne`, `prato-reforcado-carne` e `hamburguer-caseiro` (que dizia "patinho moído"): +18,85 g de proteína e +2,75 g de gordura nos 150 g.

**Fontes das Opções de Cutting e Bulk.** TACO 4ª ed. (NEPA/Unicamp, edição ampliada e revisada), valores por 100 g conferidos no PDF; o número é o da coluna "Número do alimento".

| Alimento | Fonte | kcal | P | C | G | Verificada |
|---|---|---|---|---|---|---|
| Ovo, de galinha, inteiro, cozido/10minutos | TACO 488 | 146 | 13,3 | 0,6 | 9,5 | sim (50 g de parte comestível por ovo: premissa, não verificada) |
| Queijo, minas, frescal | TACO 461 | 264 | 17,4 | 3,2 | 20,2 | sim |
| Tomate, com semente, cru | TACO 157 | 15 | 1,1 | 3,1 | 0,2 | sim |
| Tomate, molho industrializado | TACO 159 | 38 | 1,4 | 7,7 | 0,9 | sim |
| Azeite, de oliva, extra virgem | TACO 260 | 884 | 0 | 0 | 100 | sim (10 ml ≈ 9 g: densidade não verificada) |
| Abacate, cru | TACO 163 | 96 | 1,2 | 6,0 | 8,4 | sim |
| Frango, peito, sem pele, grelhado | TACO 410 | 159 | 32,0 | 0 | 2,5 | sim |
| Iogurte, natural | TACO 448 | 51 | 4,1 | 1,9 | 3,0 | sim |
| Castanha-do-Brasil, crua | TACO 589 | 643 | 14,5 | 15,1 | 63,5 | sim |
| Banana, prata, crua | TACO 182 | 98 | 1,3 | 26,0 | 0,1 | sim |
| Cuscuz, de milho, cozido com sal | TACO 533 | 113 | 2,2 | 25,3 | 0,7 | sim |
| Mel, de abelha | TACO 507 | 309 | 0 | 84,0 | 0 | sim |
| Polvilho, doce (goma de tapioca seca) | TACO 146 | 351 | 0,4 | 86,8 | Tr | parcial: é o alimento seco, não a tapioca pronta; a descrição diz "50g de goma seca" |
| Arroz, tipo 1, cozido | TACO 3 | 128 | 2,5 | 28,1 | 0,2 | sim |
| Feijão, carioca, cozido | TACO 561 | 76 | 4,8 | 13,6 | 0,5 | sim |
| Carne, bovina, patinho, sem gordura, grelhado | TACO 377 | 219 | 35,9 | 0 | 7,3 | sim |
| Pasta, cooked, enriched, without added salt (macarrão cozido) | USDA FDC 169737 (a TACO só tem "Macarrão, trigo, cru", nº 40) | 158 (660 kJ) | 5,8 | 30,9 | 0,93 | sim, mas não é a TACO |

Linhas acrescentadas no PR 3b da fase do Motor, conferidas no mesmo PDF:

| Alimento | Fonte | kcal | P | C | G | Verificada |
|---|---|---|---|---|---|---|
| Lentilha, cozida | TACO 577 | 93 | 6,3 | 16,3 | 0,5 | sim |
| Ovo, de galinha, clara, cozida/10minutos | TACO 486 | 59 | 13,4 | 0,0 | 0,1 | sim (4 claras = 130 g: premissa, não verificada) |
| Amendoim, torrado, salgado | TACO 558 | 606 | 22,5 | 18,7 | 54,0 | parcial: usada para a pasta de amendoim, que não tem linha na TACO |

Só com restrição ativa ([ADR-0029](0029-molde-nasce-da-rotina-informada.md)): `banana-pasta-amendoim`, `cuscuz-ovos`, `tapioca-frango`, `arroz-feijao-queijo`, `omelete-claras-queijo` e `arroz-feijao-lentilha`.

Opções: `omelete-queijo`, `omelete-simples`, `ovos-cozidos-abacate`, `frango-abacate`, `iogurte-castanha-banana` (Cutting: gordura e proteína em lanche e ceia); `cuscuz-banana-mel`, `tapioca-banana-mel`, `macarronada-carne`, `prato-gigante-carne` (Bulk: carboidrato alto e proteína baixa). Cada uma entra **no fim** da lista de cada slot e é escolhida só por mérito de macros (ADR-0027). **Nenhuma entra no Molde do fim de semana:** lá, a Refeição Livre (40 g de gordura estimados) carregava a gordura do dia e, com as Opções novas, o Motor deixa de precisar dela (no Bulk, a Refeição Livre no almoço cai de 74% para 32% dos cardápios) e a gordura abaixo do piso sobe de 30,7% para 44–67%. O fim de semana fica para a fase do Motor, junto da decisão "Refeição Livre não é padrão" (decisão 3 de `docs/ideias.md`). O Cutting do fim de semana (proteína abaixo de 95% em 29,8% dos casos) é limite do Molde, que tem 4 combinações. O sábado do Bulk continua 9% abaixo da meta na tela Semana. Os gramas de cada ingrediente estão na descrição da Opção; os macros são gramas × a linha da tabela acima, arredondados em cada macro, com kcal = 4P + 4C + 9G. A revisão por nutricionista continua pendente.
