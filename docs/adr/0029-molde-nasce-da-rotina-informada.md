# O Molde nasce da rotina informada

> Status: proposta. Estende o [ADR-0028](0028-moldes-separados-do-banco.md). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Planos existentes não mudam), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (sem IA), o [ADR-0011](0011-parametros-operacionais-motor-geracao.md) (fator de porção) e o [ADR-0027](0027-motor-desempata-por-macros.md) (critério de escolha).

Os Moldes padrão são a rotina de uma pessoa (ADR-0028). Para servir a outras, o Motor precisa montar o Molde a partir do que a pessoa informa, filtrar o que ela evita e ter uma regra para menores de idade.

**Decisões.** A coluna PR diz onde cada uma é implementada; só o 3a está implementado.

| # | Decisão | PR |
|---|---|---|
| 1 | `criarMolde` é uma função pura. **Sem Rotina informada, devolve `MOLDES_PADRAO`**, o mesmo objeto: a rotina original é um preset, não uma regra. | 3a |
| 2 | **Esse fallback só vale para o app atual.** O onboarding da fase 5 sempre envia a rotina. Um teste registra que só o onboarding atual gera sem ela. | 3a |
| 3 | De 3 a 6 refeições por dia. O pré-treino só existe em dia de treino, **conta entre as refeições** (substitui um lanche) e não existe com 3. | 3a |
| 4 | O app propõe os horários a partir de acordar, dormir e treino; o usuário pode editar. | 3a |
| 5 | Todas as Opções do Banco do tipo do slot concorrem, na ordem do Banco. **Sem teto e sem truncar por ordem.** | 3a |
| 6 | Refeição Livre desligada por padrão. Ligada, o almoço do dia escolhido é **só** a Refeição Livre, e o aviso do dia diz quando a soma foge da meta. | 3a (molde), 3b (aviso) |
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
- Sem horário de treino informado, o pré-treino fica onde estaria o lanche.
- O onboarding da fase 5 valida essas entradas antes de chamar o Motor, com mensagens amigáveis; o erro do Motor é só a defesa.

**Depende de nutricionista**, antes de o app ser usado por terceiros:

- a regra para menores, inclusive Bulk, proteína por g/kg e o uso de Mifflin-St Jeor nessa idade;
- o piso de kcal para qualquer usuário: valor, fonte e se é aviso ou bloqueio (sem piso até lá);
- os macros das Opções novas e das atuais;
- o texto de restrição e a marcação dos ingredientes;
- o vegetariano abaixo da meta de proteína;
- o fator de atividade depender dos dias de treino;
- a Refeição Livre como marcador de 900 kcal.

**Consequências.**

- O schema do Plano e o IndexedDB não mudam. A rotina, as restrições e os suplementos **não são persistidos**: guardar isso no Usuário fica para a fase 5, com ADR próprio.
- A ordem das Opções no Banco passa a ser o último desempate também nos Moldes gerados (ADR-0027).
- Com 6 refeições há até 226.800 combinações por Perfil de Dia. Um teste falha acima de 250.000 por Molde, para o crescimento do Banco não passar despercebido. Medido no Chromium com a CPU limitada em 6x (sem celular real): gerar o Plano leva cerca de 0,1 s com 5 refeições, 1,2 a 1,5 s com 6 e 3 s no pior caso (6 refeições e sete horários de treino diferentes).
- Até a fase 4, os dias de treino informados só filtram as sessões fixas por dia da semana (`SESSOES_SEMANA`): o onboarding não deve perguntar os dias antes disso.

**Rejeitamos** uma regra genérica que reproduzisse os Moldes padrão (eles se contradizem: há treino sem pré-treino e pré-treino sem treino), um teto de Opções por ordem, relaxar restrição para preencher slot e gravar avisos no Plano.
