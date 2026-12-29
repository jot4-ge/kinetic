# A divisão de treino nasce da rotina informada

> Status: aceita (29/12/2026), com as pendências listadas em "Depende de profissional de educação física". Estende o [ADR-0029](0029-molde-nasce-da-rotina-informada.md) (decisão 15). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Planos existentes não mudam), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (sem IA), o [ADR-0023](0023-atividade-livre-entidade-propria-fora-do-plano.md) e o [ADR-0024](0024-jiu-jitsu-unificado-na-atividade-livre.md). Um trecho do [ADR-0021](0021-rotina-de-treino-fora-do-plano-imutavel.md) foi revisado por causa dele, no [ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md).

As sessões de treino são presas ao dia da semana (`SESSOES_SEMANA`), e o Motor só filtra as dos dias pedidos. Quem pede segunda, quarta e sexta recebe duas sessões, as duas de peito; quem pede sexta e domingo não recebe nenhuma, sem aviso. Das 127 combinações possíveis de dias, 96 deixam algum dia pedido sem sessão, 63 ficam sem quadríceps e só 12 saem completas. Hoje isso não aparece porque o onboarding não envia os dias, mas ele vai perguntar na fase 5.

**Decisões.** A coluna PR diz onde cada uma é implementada.

| # | Decisão | PR |
|---|---|---|
| 1 | **Sem Rotina informada, o treino é o atual, campo a campo**, inclusive o filtro de quem passa só `dias_treino`. As cinco sessões são um preset, não uma regra. Uma referência congelada guarda isso (`treino-padrao.golden.json`). | 4a |
| 2 | Cada exercício do Banco tem padrão de movimento, local e nível, num arquivo à parte do tipo `Exercicio`, que é gravado no aparelho. | 4a |
| 3 | Com Rotina informada, a divisão depende do número de dias e de haver dias seguidos (tabela abaixo). | 4b |
| 4 | **Nenhum dia pedido fica sem sessão**, e nenhum grupo principal cai em dois dias seguidos. Domingo e segunda são seguidos. | 4b |
| 5 | Sete dias são aceitos, com uma sessão mais curta só de abdômen e um aviso, sem alegação de saúde. | 4b |
| 6 | **O tempo por treino limita só o número de exercícios**, cortando do fim de uma lista em ordem de prioridade. As séries não mudam: são fixas no Banco, e variá-las exigiria mudar o schema. | 4c |
| 7 | A experiência e o local filtram os exercícios e **nunca são relaxados**: valem os do nível pedido e os abaixo, nunca acima. | 4c |
| 8 | Academia e, desde o PR 4d, casa com halteres têm cobertura. **O local não relaxa o filtro**: onde falta exercício, o Motor devolve o treino incompleto, com o aviso de cobertura insuficiente. Casa sem equipamento fica fora da fase 4, e o onboarding da fase 5 não a oferece. | 4c, 4d |
| 9 | Menores de 18 anos não recebem exercício de nível avançado nem até a falha. | 4c |
| 10 | Os avisos são calculados na geração e **nunca gravados no Plano**, no contrato do ADR-0029. | 4b (sete dias), 4c (os outros) |
| 11 | A divisão mora no Plano, em `sessoes_treino`, no formato atual. O schema não muda. | — |
| 12 | Atividade livre e Jiu-jítsu não contam como dia de treino, e o Motor não os lê. | — |

**Divisão por número de dias:**

| Dias | Divisão |
|---|---|
| 1 | Corpo inteiro |
| 2 separados | Corpo inteiro A e B |
| 2 seguidos | Superior, Inferior |
| 3 separados | Corpo inteiro A, B e C |
| 3, com dias seguidos | Empurrar, Puxar, Pernas |
| 4 | Superior A, Inferior A, Superior B, Inferior B |
| 5 | Superior, Inferior, Empurrar, Puxar, Pernas |
| 6 | Empurrar, Puxar, Pernas, duas vezes (A e B) |
| 7 | A de 6 dias, mais uma sessão só de abdômen |

Com sete dias, a sessão de abdômen é a do segundo dia de treino da semana (terça).

**Como a sessão é montada (4b).** Cada sessão tem uma lista de vagas em ordem de prioridade, e cada vaga pede um padrão de movimento (`divisoes.ts`). A vaga fica com o exercício menos usado na semana e, no empate, com o primeiro na ordem do Banco, sem repetir na mesma sessão. Vaga sem exercício que sirva fica de fora: nada é improvisado. Sem o campo `treino` na rotina, vale 60 min (6 exercícios), academia e nível intermediário. Dia repetido ou desconhecido na rotina é erro, e rotina sem dias dá um Plano sem sessões.

**Tempo, experiência e local (4c).** Entram pelo campo opcional `treino` da Rotina informada (`tempo_min`, `experiencia`, `local`), que não é gravado no Plano nem no Usuário. Valor desconhecido é erro. Três ajustes na montagem:

- no Corpo inteiro B, os ombros são a terceira vaga: com 30 ou 45 min, só quem treina 1 dia por semana fica sem eles;
- quando a sessão sairia igual a outra da semana, a próxima vaga da lista entra no lugar do último exercício;
- quando não há composto para o nível e o local, a vaga aceita o isolado do mesmo grupo. É o caso da puxada vertical em casa com halteres.

**Avisos do 4c.** Um para o grupo grande que não coube no tempo, um para o Banco que não tem exercício que baste e um para o menor de 18 anos que pede o nível avançado. O segundo só sai quando uma sessão fica menor do que o tempo permite ou quando falta exercício para um grupo grande; usar um nível abaixo do pedido, sozinho, não gera aviso. Em casa sem equipamento, um dia pode ficar com a sessão vazia: ela continua no Plano, com o aviso.

**Dia sem exercícios, nas telas (PR 4d).** A sessão vazia aparece com texto próprio: "Dia sem exercícios" em Hoje e na página do dia, "Treino · sem exercícios" na Semana e "Sem exercícios" no Calendário e no Diário. Ela **não conta como treino planejado** na Semana, no Diário nem no Progresso, e não tem botão de concluído nem horário a definir. Na Semana, soma em "descansos". A Aderência não muda, porque só mede refeições. O "Dia cumprido" depende só das refeições, como num dia de descanso. O Plano sem rotina não tem sessão vazia, então nada muda para quem já usa o app.

**Ids das sessões.** As novas têm id próprio, com o dia e a sessão (`sessao-terca-puxar-a`). Os antigos (`sessao-terca`) continuam valendo: as telas procuram a sessão pelo dia da semana, não pelo id. O schema do Plano não mudou.

**Treino e cardápio.** Saem da mesma lista de dias. Nenhum dia sem treino recebe pré-treino. Nem todo dia de treino o recebe: com 3 refeições, ou com o treino perto demais de outra refeição, ele não existe (ADR-0029).

Os ombros ficam todos em Empurrar, inclusive o posterior: em Puxar, o mesmo grupo cairia em dias seguidos.

**Tempo por treino.** 30 min: 3 exercícios. 45 min: 4. 60 min: 6. 75 min: 8, que é o teto. Vem de uma estimativa de 8,2 min por exercício (3 s por repetição, 90 s de descanso, 1 min de troca) mais 5 min de aquecimento. São suposições do produto.

**Cobertura do Banco.** Exercícios por grupo principal, para iniciante / intermediário / avançado, com a classificação provisória dos PRs 4a e 4d:

| Grupo | Academia | Casa com halteres e banco | Casa sem equipamento |
|---|---|---|---|
| Peito | 5 / 10 / 10 | 3 / 5 / 5 | 0 / 1 / 1 |
| Costas | 8 / 10 / 10 | 4 / 5 / 5 | 0 |
| Ombros | 6 / 7 / 8 | 4 / 5 / 6 | 0 |
| Bíceps | 5 / 7 / 7 | 3 / 4 / 4 | 0 |
| Tríceps | 4 / 4 / 4 | 3 / 3 / 3 | 0 |
| Quadríceps | 6 / 9 / 9 | 4 / 5 / 5 | 1 / 1 / 1 |
| Isquiotibiais | 4 / 6 / 6 | 2 / 3 / 3 | 1 / 1 / 1 |
| Panturrilha | 3 / 3 / 4 | 2 / 2 / 2 | 1 / 1 / 1 |
| Abdômen | 4 / 5 / 5 | 3 / 4 / 4 | 3 / 4 / 4 |

Glúteo só aparece como grupo secundário. Na academia e em casa com halteres, com 60 ou 75 min, peito, costas, ombros, quadríceps e isquiotibiais aparecem nas 127 combinações, em qualquer nível.

**Curadoria do PR 4d.** Entraram 20 exercícios novos, nenhum "até a falha". Os 43 originais não mudaram de prescrição ([ADR-0031](0031-sincronizacao-do-banco-de-exercicios.md)), e o treino sem rotina não usa os novos. Em número de combinações de dias, das 127:

| Lacuna | Antes | Depois |
|---|---|---|
| Iniciante na academia, 75 min: dia de pernas com 6 exercícios, e não 8 | 99 | 0 |
| Academia, 4 dias ou mais: exercício de perna repetido, intermediário e avançado | 64 | 0 |
| O mesmo, iniciante | 64 (até 4 exercícios) | 64 (só o stiff) |
| Casa com halteres, 60 ou 75 min: grupo grande sem exercício | 127 | 0 |
| Casa com halteres, até 60 min: treino menor do que o tempo permite | 99 a 120 | 1 do iniciante (45 e 60 min), 0 dos outros |
| Casa com halteres, 75 min: o mesmo | 127 | 57 (treino de puxar com 6 ou 7 exercícios) |
| 75 min: semana sem panturrilha | 21 | 7 (quem treina 1 dia) |
| 60 min: semana sem bíceps, tríceps ou panturrilha | 28 | 28 |

- **Panturrilha:** no Corpo inteiro B, a 8ª vaga passou de tríceps para panturrilha. Na academia e em casa com halteres, só muda o treino de 75 min, e essa troca não fez nenhum grupo faltar em mais semanas. O tríceps segue no Corpo inteiro A.
- **As 28 combinações de 60 min** vêm da ordem das vagas, não da falta de exercício: bíceps e tríceps são as últimas. Trocar isso tiraria o abdômen dessas semanas, e fica para o profissional.
- **"Panturrilha em pé (carga máxima)"** passou para o nível avançado: só a classificação mudou. Menores, iniciantes e intermediários recebem "Panturrilha em pé na máquina". O treino sem rotina continua com o exercício antigo.
- **Casa sem equipamento** pediria mais uns 14 exercícios, e bíceps continuaria sem nenhum. Fica fora da fase 4.

**O que piorou com os exercícios novos (aceito pelo dono do projeto).** Antes, a vaga de perna sem exercício era pulada, e entravam bíceps, tríceps ou abdômen, que estão no fim da lista. Com a perna no lugar, eles saem das sessões curtas. Semanas sem cada grupo, das 127, antes → depois:

| Local e tempo | Bíceps | Tríceps | Abdômen |
|---|---|---|---|
| Casa com halteres, 30 min | 63 a 70 → 70 | 70 a 91 → 91 | 7 a 28 → 126 |
| Casa com halteres, 45 min | 7 a 63 → 70 | 28 a 70 → 70 | 0 → 126 |
| Casa com halteres, 60 min | 0 → 28 | 0 → 28 | 0 → 0 |
| Academia, iniciante, 30 e 45 min | não mudou | não mudou | 63 → 126 |

O resultado é igual ao do intermediário na academia, que não mudou. A prioridade dos grupos pequenos em 30 e 45 min fica para o profissional de educação física.

**Pendência de teste, sem relação com a divisão:** o teste visual "diário na troca de era" oscilou uma vez nas verificações do PR 4d (posição da rolagem). A investigar: `docs/ideias.md`.

**PRs:**

- **4a:** este ADR, a referência congelada e a classificação dos exercícios. Nada muda no que o Motor gera.
- **4b:** a divisão por número de dias, só com Rotina informada, e o aviso de sete dias. Nada muda no app até o onboarding da fase 5 enviar a rotina.
- **4c:** tempo, experiência, local, regra de menores e os outros avisos. Só o Motor.
- **Sincronização do Banco de exercícios**, em PR próprio antes do 4d. O aparelho só recebe a lista de exercícios na primeira abertura do app: um exercício novo não chegaria a quem já usa e sumiria da sessão sem aviso. A sincronização só adiciona ou atualiza por id, nunca apaga nem altera dados do usuário. Se precisar subir `DB_VERSION`, para e volta para decisão.
- **4d:** em dois PRs. O primeiro é a curadoria, com casa com halteres. O segundo trata nas telas o dia sem exercícios (acima) e o exercício que o app não conhece (ADR-0031), e era **pré-requisito para o onboarding oferecer "casa"**.
- **Oferecer Plano novo quando a rotina muda** (abaixo), em PR próprio, com ADR e aprovação separados: depois do 4d, junto da persistência de rotina, restrições e suplementos, e antes do onboarding da fase 5.

**Mudar a rotina oferece um Plano novo (alternativa B, implementada pelo [ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md)).** O ADR-0021 dizia que "dias, tempo e local podem mudar quando você quiser, sem criar um plano novo". Com a divisão gravada no Plano, mudar dias, tempo, experiência ou local não muda o treino. Esse trecho foi revisado: a mudança **oferece** um Plano novo, reaproveitando a sugestão do [ADR-0018](0018-progresso-de-peso-entidade-propria.md) (a que hoje aparece quando o peso diverge), **sem forçar**. Quem recusa fica com o Plano como está. Horário e duração de cada dia continuam mudando à vontade, como hoje.

**As alternativas de interface.** Valem para dias, tempo por treino, experiência e local. Horário e duração de cada dia seguem fora disso.

| | Onde o convite aparece | Hoje e Semana enquanto a rotina diverge |
|---|---|---|
| A | Só no cartão "Plano atual" do Perfil, no lugar da sugestão do ADR-0018 | Sem mudança: mostram o Plano |
| **B (escolhida)** | Ao salvar a mudança ("Gerar plano novo" ou "Manter o atual") e, para quem mantém, o convite do Perfil como em A | Sem mudança: mostram o Plano |
| C | Como B, mais uma linha em Hoje e na Semana | Mostram o Plano e a linha "Sua rotina mudou. Este treino é do plano atual." |

- **Nas três:** nada muda sem a pessoa aceitar. Aceitar passa pela confirmação de hoje (o Plano atual é arquivado) e pelos avisos da geração. O Plano arquivado e os Registros não mudam. O Plano novo começa uma Era e traz treino e cardápio novos: o pré-treino acompanha os dias novos.
- **Quem mantém o atual** fica com treino e cardápio congelados, inclusive o pré-treino nos dias antigos. A Aderência segue contando os dias do Plano.
- **Peso e rotina ao mesmo tempo:** um convite só, com os dois motivos.
- **Por que B:** pergunta na hora em que a pessoa mudou algo, sem repetir o aviso em telas de uso diário. A é fácil de não ver, porque a pessoa salva e nada acontece. C deixa um aviso fixo para quem já escolheu manter.
- **Custo comum:** o app precisa guardar a rotina desejada e a que gerou o Plano, para comparar. São campos opcionais novos no Usuário: é mudança de schema, e por isso tem ADR e PR próprios. Sem a segunda, só a mudança de dias seria percebida.
- **Mais Eras:** cada aceite cria uma, o efeito que o ADR-0021 queria evitar. Por isso o app oferece e não força.

**Pendência para o profissional de educação física, a resolver antes do onboarding:** "Panturrilha em pé (carga máxima)" prescreve carga no nome. Com rotina informada, desde o PR 4d só o adulto do nível avançado a recebe. O treino sem rotina, que é o do app hoje, ainda a usa para todos, inclusive menores de 18 anos.

**Depende de profissional de educação física**, antes de o app ser usado por terceiros. A fase 6, que era só do nutricionista, passa a incluir essa revisão.

Primeiro, seis dos exercícios novos do PR 4d:

- `stiff-uma-perna` e `agachamento-bulgaro`: equilíbrio e técnica, no nível intermediário;
- `subida-no-banco`: altura e firmeza do banco, no nível iniciante;
- `pullover-chao` e `triceps-frances`: haltere acima da cabeça, no nível iniciante;
- `cadeira-na-parede`: ocupa a vaga de isolado de quadríceps em casa, mas não é um isolado.

Depois:

- os nomes, séries, repetições, níveis e locais dos 20 exercícios novos, que são **provisórios**;
- o nível, o local e o padrão de movimento de cada exercício;
- os tempos: descanso, aquecimento, troca, minutos por exercício e o teto de 8;
- os limites para menores de 18 anos: nível, falha, carga e número de dias;
- os limites para iniciantes;
- como a pessoa decide se é iniciante, intermediária ou avançada: o texto de apoio do onboarding;
- menores de 18 anos que escolhem 6 ou 7 dias, ou 75 min: hoje não há limite;
- o padrão de 60 min, já marcado no onboarding;
- o texto do aviso de sete dias;
- a divisão por número de dias e a regra dos dias seguidos;
- sete dias sem descanso, e a soma com lutas e corridas;
- a ordem de prioridade dos exercícios em cada sessão, sobretudo a dos grupos pequenos (bíceps, tríceps, panturrilha e abdômen) em 30 e 45 min;
- séries e repetições iguais para todos os níveis e objetivos;
- os nomes que prescrevem ("carga máxima", "drop set", "superset"). "Face pull (saúde do manguito)" virou "Face pull" no PR 4d;
- quatro nomes que sugerem resultado ou ênfase, mantidos por ora: "Remada curvada (cotovelo para fora — foco V-taper)", "Crucifixo inverso (posterior 3D)", "Puxada frontal pegada larga (foco dorsais)" e "Pull-over com haltere (alongamento dorsal)".

**Rejeitamos** o ABC para qualquer número de dias (sobra grupo com 1 ou 2 dias), estender a divisão atual (pernas só no quinto dia), calcular a divisão na leitura a partir da Rotina de treino (ela não guarda histórico, então mudar um dia mudaria o treino e a aderência de dias passados) e tirar um dia pedido sem avisar.

**Nota ([ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md)):** a rotina desejada fica no Usuário, e a que gerou o Plano fica no próprio Plano, e não no Usuário como este ADR previa: assim as duas gravações não divergem. O campo `treino` passa a ser gravado com ela. A alternativa B da oferta foi a escolhida e fica no Perfil, e o trecho do ADR-0021 foi revisado.
