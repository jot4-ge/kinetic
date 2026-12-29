# O Molde nasce da rotina informada

> Status: aceita (28/12/2026), com as pendências listadas no fim. Estende o [ADR-0028](0028-moldes-separados-do-banco.md). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Planos existentes não mudam), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (sem IA), o [ADR-0011](0011-parametros-operacionais-motor-geracao.md) (fator de porção) e o [ADR-0027](0027-motor-desempata-por-macros.md) (critério de escolha).

Os Moldes padrão são a rotina de uma pessoa (ADR-0028). Para servir a outras, o Motor precisa montar o Molde a partir do que a pessoa informa, filtrar o que ela evita e ter uma regra para menores de idade.

**Decisões.** A coluna PR diz onde cada uma é implementada; do 3a ao 3d, tudo está implementado.

| # | Decisão | PR |
|---|---|---|
| 1 | `criarMolde` é uma função pura. **Sem Rotina informada, devolve `MOLDES_PADRAO`**, o mesmo objeto: a rotina original é um preset, não uma regra. | 3a |
| 2 | **Esse fallback só vale para o app atual.** O onboarding da fase 5 sempre envia a rotina. Um teste registra que só o onboarding atual gera sem ela. | 3a |
| 3 | De 3 a 6 refeições por dia. O pré-treino só existe em dia de treino, **conta entre as refeições** (substitui um lanche) e não existe com 3. | 3a |
| 4 | O app propõe os horários a partir de acordar, dormir e treino; o usuário pode editar. | 3a |
| 5 | Todas as Opções do Banco do tipo do slot concorrem, na ordem do Banco. **Sem teto e sem truncar por ordem.** | 3a |
| 6 | Refeição Livre desligada por padrão. Ligada, a pessoa escolhe **o dia da semana e a refeição (almoço ou jantar; padrão almoço)**, e esse slot é **só** a Refeição Livre. O aviso do dia diz quando a soma foge da meta. Um dia por semana, ou nenhum. | 3a (molde), 3d (escolha e aviso) |
| 7 | Mudar os dias de treino não muda o cardápio: o Plano fica congelado e o app oferece um Plano novo. | fase 5 |
| 8 | Suplementos só para quem disser que usa. Sem whey, as Opções marcadas `suplemento` saem. **Sem creatina, o item "Tomar creatina e vitaminas" sai inteiro do checklist.** | 3b |
| 9 | A restrição filtra o Banco em `resolverMoldes` e **nunca é relaxada**. Slot sem Opção sai do Perfil de Dia. O texto não pode parecer garantia para alérgicos. | 3b |
| 10 | Os avisos (meta não cabe, slot removido, pouca variedade, **proteína baixa**) são calculados na geração e **nunca gravados no Plano**. | 3b |
| 11 | O enum de restrições **não é ampliado** (soja, tofu). O vegetariano abaixo da meta de proteína recebe o aviso de proteína baixa. | 3b |
| 12 | Seis Opções novas que só entram com restrição ativa, sem `arroz-feijao-ovos`; a sexta é arroz, feijão e lentilha. A lentilha usa a linha da TACO por ingrediente; o que não for verificado vai para a lista do nutricionista em `docs/ideias.md`. | 3b |
| 13 | Menor de 18 anos nunca recebe meta abaixo da manutenção: Cutting é gerado como Manutenção, e o Plano grava o **objetivo efetivo**. O aviso é explícito e visível, sem alegação de saúde. Bulk para menores não muda agora. | 3c |
| 14 | O fator de atividade não muda nesta fase. | — |
| 15 | A divisão de treino por dia tem ADR próprio (fase 4). | — |

**Regras do Molde gerado** (3a):

- Há ao menos **12 horas** entre acordar e dormir, e o treino cai dentro desse período. Fora disso, `criarMolde` recusa a rotina.
- O pré-treino é uma hora antes do treino. Se essa hora fica a **menos de 1 hora** do café, do almoço, do jantar ou da ceia, essa refeição faz o papel e não há slot de pré-treino.
- **O pré-treino nunca cai antes de acordar** (correção de 29/12/2026). Se a hora dele cair antes, o dia fica sem pré-treino e mantém o lanche, como na regra acima. Antes, acordar às 05:30 e treinar às 06:00 dava pré-treino às 05:00. Acontecia com treino até 40 min depois de acordar, com 4 a 6 refeições. Só muda Planos novos com rotina.
- Sem horário de treino informado, o pré-treino fica onde estaria o lanche.
- O onboarding da fase 5 valida essas entradas antes de chamar o Motor, com mensagens amigáveis; o erro do Motor é só a defesa.

**Regras das restrições, dos suplementos e dos avisos** (3b):

- `RotinaInformada` ganha `restricoes` (lactose, glúten, oleaginosas, ovo e "carne" para vegetariano) e `suplementos` (`whey` e `creatina`). **Ausente = não informado: nada muda.** "Não usa whey" tira as Opções marcadas `suplemento`. Restrição que não existe no enum é erro, não é ignorada.
- `resolverMoldes` recebe o que evitar e tira as Opções marcadas. Um teste de propriedade confere os cardápios gerados pelo marcador e, à parte, pelos ingredientes da descrição.
- As seis Opções novas têm `so_com_restricao` no Banco. **Suplemento desligado ("não usa whey") conta como restrição ativa para elas**, mesmo sem nenhuma outra: sem elas, o pré-treino teria uma Opção só, e a proteína abaixo de 95% da meta no Cutting com 5 refeições iria de 7% para 20% dos casos.
- **Na dúvida, o marcador entra.** `macarronada-carne`, `hamburguer-caseiro` e `sanduiche-pasta-amendoim` passam a ter "ovo", porque o macarrão, o pão de hambúrguer e o pão de forma podem levar ovo conforme a marca. As três estão nos Moldes padrão, então **os Planos novos da rotina padrão passam a gravar "ovo" em `restricoes` dessas três Opções**; escolhas, porções, macros e textos não mudam, nem os Planos existentes. `perfis-padrao.golden.json` foi refeito só por isso, com o diff aprovado pelo dono do projeto; `cardapios.golden.json` não mudou.
- `gerarPlanoComAvisos` devolve `{ plano, avisos }`; `gerarPlano` continua devolvendo só o Plano. Sem rotina, só saem os da meta (3c).

| Aviso | Quando sai |
|---|---|
| `restricoes-ativas` | sempre que há restrição: o filtro ajuda, não é garantia; conferir rótulos; em caso de alergia, um profissional |
| `refeicao-sem-opcao` | a restrição deixou uma Refeição sem Opção e ela saiu do dia |
| `proteina-vegetariano` | vegetariano com proteína abaixo de 95% da meta (`PISO_PROTEINA_PCT`) em algum dia |
| `proteina-refeicao-livre` | proteína estimada do dia da Refeição Livre abaixo de 95% da meta (3d) |
| `meta-nao-cabe` | kcal fora de ±3% da meta (`TOLERANCIA_META`) em algum dia, para cima ou para baixo |

- O dia da Refeição Livre fica fora dos avisos dos outros dias e tem os próprios, de kcal e de proteína (3d). O aviso de pouca variedade (decisão 10) não foi feito.

**Remedição de 3 a 6 refeições** com a ordem real do Banco: 2.400 perfis fictícios, sem restrição, um dia com treino e um sem (com 3 refeições os dois são iguais). % dos dias:

| Refeições | Kcal abaixo de −3% | Kcal acima de +3% | Proteína < 95% | Onde a meta não cabe |
|---|---|---|---|---|
| 3 | 4,6 | 0 | 5,4 | Bulk (11,7%) |
| 4 | 0,3 | 0,1 | 3,5 | Bulk (1,1%) |
| 5 | 0 | 0,6 | 2,0 | Cutting (2,4%) |
| 6 | 0 | 3,4 | 1,5 | Cutting (11,2%) |

Com 3 refeições falta comida para metas altas; com 6, sobra para metas baixas.

**Refeição Livre pela rotina** (3d):

- `RotinaInformada.refeicoes_livres` é uma **lista** de `{ dia, refeicao }`, com no máximo `MAX_REFEICOES_LIVRES` (1) item. Liberar mais dias é mudar esse número. Ausente ou vazia = desligada. Dia ou refeição desconhecidos são erro.
- Ela é **fixa**: a única Opção do slot, com a estimativa do Banco (900 kcal), nunca escalada. O Motor ajusta as outras Refeições do dia. O filtro de restrições não vale para ela, e o aviso `restricoes-ativas` diz isso.
- Se o dia fica fora de ±3%, sai um `meta-nao-cabe` só dele (`refeicao_livre: true`), que cita o dia, a refeição e a estimativa.
- Se a proteína do dia (as outras Refeições mais a estimativa dela) fica abaixo de 95% da meta, sai um `proteina-refeicao-livre`, informativo, para qualquer pessoa. O texto diz que os valores são estimados.
- Almoço ou jantar dá os mesmos números: os dois são do tipo `principal` e concorrem com as mesmas Opções.
- **Sem Rotina informada nada muda**: a Refeição Livre continua como uma das Opções do almoço do fim de semana.

Medido no fim de semana do Molde gerado, com 3 a 5 refeições (2.400 perfis adultos fictícios; sábado com treino e domingo sem, juntos). % dos dias, desligada → ligada:

| Objetivo | Kcal fora de ±3% (= aviso) | Proteína < 95% (= aviso) | Gordura abaixo do piso |
|---|---|---|---|
| Cutting | 0,8 → 23,2 | 11,9 → 58,8 | 40,4 → 39,6 |
| Manutenção | 1,1 → 8,7 | 0,1 → 23,8 | 25,7 → 15,5 |
| Bulk | 4,2 → 10,2 | 0,0 → 6,6 | 27,5 → 6,5 |
| Recomposição | 1,1 → 8,7 | 2,4 → 35,6 | 24,1 → 16,6 |

O aviso de kcal sai quase sempre para metas abaixo de 1.500 kcal com qualquer número de refeições, abaixo de 1.750 com 5 e abaixo de 2.000 com 6; e, para cima, em metas acima de 3.500 kcal com 3 refeições e de 4.000 com 4. **No Cutting, a Refeição Livre deixa a proteína do dia abaixo de 95% em mais da metade dos casos**, e o aviso informa. A estimativa fixa pesa muito em meta baixa: 900 kcal são cerca de 56% de uma meta de 1.600. Avaliar uma estimativa proporcional à meta na fase 5.

**Limites de segurança** (3c), todos **provisórios até a revisão de nutricionista** e em `src/motor-geracao/limites.ts`:

- **Menor de 18 anos em Cutting é gerado como Manutenção.** O Plano inteiro (meta, macros e cardápio) é o de Manutenção e grava o objetivo efetivo. O Usuário continua guardando o objetivo pedido, que já era um campo dele: não foi preciso marcar "ajustado" no Plano.
- **Bulk, Manutenção e Recomposição para menores não mudam.**
- **Idade abaixo de 14 anos é erro no Motor** (`IDADE_MINIMA`, a mesma constante do onboarding).
- **Piso de kcal para qualquer pessoa e objetivo** (`PISO_KCAL`): **1.200 kcal para o sexo feminino e 1.500 kcal para o masculino**. A meta calculada abaixo dele sobe para ele, os macros são calculados sobre a meta efetiva, e é ela que o Plano grava. A comparação usa a meta arredondada. `cardapios.golden.json` foi refeito só nas 2 linhas (de 300) com meta abaixo do piso, com o diff aprovado pelo dono do projeto.
- Os avisos `objetivo-ajustado` e `meta-no-piso` saem com ou sem Rotina informada. O onboarding os mostra **antes de gravar**, numa etapa em que dá para voltar.
- O piso pode ficar acima do gasto estimado de pessoas pequenas e pouco ativas. Aí o Plano sai acima da manutenção, mesmo com o objetivo Cutting, e o aviso fala em "uma meta menor" em vez de "um déficit maior".

**Depende de nutricionista**, antes de o app ser usado por terceiros:

- a regra para menores (Manutenção no lugar de Cutting), Bulk para menores, proteína por g/kg e o uso de Mifflin-St Jeor nessa idade;
- o piso de kcal para qualquer usuário: valor por sexo (hoje 1.200 e 1.500, provisórios), fonte, se vale o mesmo para menores e o que fazer quando ele passa do gasto estimado;
- os macros das Opções novas e das atuais;
- o texto de restrição e a marcação dos ingredientes;
- o vegetariano abaixo da meta de proteína;
- o fator de atividade depender dos dias de treino;
- a Refeição Livre como marcador de 900 kcal, e a proteína do dia dela no Cutting.

**Consequências.**

- O schema do Plano e o IndexedDB não mudam. A rotina, as restrições e os suplementos **não são persistidos**: guardar isso no Usuário fica para a fase 5, com ADR próprio.
- A ordem das Opções no Banco passa a ser o último desempate também nos Moldes gerados (ADR-0027).
- Com 6 refeições há até 226.800 combinações por Perfil de Dia. Um teste falha acima de 250.000 por Molde, para o crescimento do Banco não passar despercebido. **Com restrição, as seis Opções novas levam o teto a 512.000** (sem oleaginosas, com whey) e a 433.664 (sem whey): outro teste guarda esse teto.
- **Desempenho (PR 3e).** O Motor continua visitando **todas** as combinações, na mesma ordem e com o mesmo desempate: sem heurística e sem truncar Opções. Mudou como ele calcula:
  - dias com as mesmas Opções na mesma ordem são resolvidos uma vez;
  - cada metade do dia é somada antes para cada um dos 17 fatores, e juntar as duas troca a soma de seis Opções por uma;
  - as somas ficam em colunas de números, sem um objeto por combinação.

  A soma em metades é exata porque os macros são inteiros, e um teste compara a escolha com a enumeração direta. Medido no Chromium com a CPU limitada em 6x (sem celular real), 9 atletas fictícios:

  | Geração do Plano | Antes: mediana / maior | Depois: mediana / maior |
  |---|---|---|
  | 6 refeições | 1.051 / 1.164 ms | 81 / 109 ms |
  | 6 refeições, sete horários de treino | 2.542 / 2.762 ms | 160 / 201 ms |
  | 6 refeições, sem oleaginosas (512 mil) | 2.726 / 3.190 ms | 217 / 280 ms |
  | Pior caso: sem oleaginosas, um dia de descanso e seis horários | 7.623 / 8.485 ms | 459 / 585 ms |

  Não foi preciso Web Worker. O pior Plano visita 1,74 milhão de combinações: 512 mil no dia sem treino e 307 mil em cada uma das quatro posições do pré-treino. Sem o pré-treino antes de acordar, restam três posições: 1,43 milhão.
- Até a fase 4, os dias de treino informados só filtram as sessões fixas por dia da semana (`SESSOES_SEMANA`): o onboarding não deve perguntar os dias antes disso.

**Rejeitamos** uma regra genérica que reproduzisse os Moldes padrão (eles se contradizem: há treino sem pré-treino e pré-treino sem treino), um teto de Opções por ordem, relaxar restrição para preencher slot e gravar avisos no Plano.

**Pendências na aceitação** (28/12/2026):

- **PR 3e, desempenho: resolvida em 28/12/2026.** O pior caso ficou abaixo de 1 s com CPU 6x (0,59 s), sem Web Worker. Números em "Consequências".
- **Tudo o que está em "Depende de nutricionista"**, que bloqueia o uso por terceiros.

**Nota ([ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md)):** a rotina, as restrições e os suplementos passam a ser gravados, em campos opcionais: a desejada no Usuário e a que gerou o Plano no próprio Plano. A oferta de Plano novo (decisão 7) fica no Perfil. Os avisos continuam fora do que é gravado.
