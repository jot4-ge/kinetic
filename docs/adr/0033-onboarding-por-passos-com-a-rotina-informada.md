# Onboarding por passos com a rotina informada

> Status: proposta (29/12/2026). As decisões abaixo foram aprovadas pelo dono do projeto; o ADR passa a "aceita" no fim da fase 5. Estende o [ADR-0029](0029-molde-nasce-da-rotina-informada.md) (decisão 2: o onboarding sempre envia a rotina) e o [ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md) (onde a rotina mora). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Plano imutável), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (Motor determinístico) e o [ADR-0021](0021-rotina-de-treino-fora-do-plano-imutavel.md) (o horário de treino é da Rotina de treino).

O Motor já gera a partir da rotina da pessoa, e o app já a guarda. Mas o primeiro uso ainda é um formulário só, que não pergunta a rotina: todo Plano novo sai do cronograma padrão, que é a rotina de uma pessoa.

**Decisões.** A coluna PR diz onde cada uma é implementada.

| # | Decisão | PR |
|---|---|---|
| 1 | **O primeiro uso é por passos** e **sempre envia a rotina** ao Motor. Sem rotina, só gera quem já usa o app e ainda não a informou. | 1 |
| 2 | **São nove passos curtos:** aviso de dados, sobre você, objetivo e atividade, dias de treino, como você treina, horários, o que evitar e suplementos, Refeição Livre, revisão. | 1 (seis), 2 (oito), 3 (nove) |
| 3 | **O rascunho fica só na memória.** Fechar ou recarregar o app recomeça do zero: são dados sensíveis, e nada é guardado sem a pessoa concluir. | 1 |
| 4 | **Nada é gravado antes da revisão.** O Plano é gerado em memória ao entrar nela, e só o botão final grava. | 1 |
| 5 | **Os avisos da geração aparecem na revisão**, antes de gravar, e nunca são gravados (ADR-0029). | 1, 2 (blocos com título e "Editar") |
| 6 | **O passo está no endereço** (`/onboarding?passo=horarios`), sem nenhuma resposta. O voltar do aparelho volta um passo. | 1 |
| 7 | **Zero dias de treino é aceito, com um gesto explícito** ("Não vou treinar agora"), que pula "Como você treina" e o horário de treino. | 1 |
| 8 | **Abaixo de 14 anos o fluxo para** no passo da idade, com a explicação, e nada é gravado. O Motor continua recusando, como defesa. | 1 |
| 9 | **De 14 a 17 anos, Cutting e o nível avançado podem ser marcados**, com o aviso na hora e outra vez na revisão. A regra continua só no Motor. | 1 |
| 10 | **O aceite do aviso de dados não é gravado na v1.** O dado não sai do aparelho. A v2 vai pedir um consentimento próprio, com outro texto. | 3 |
| 11 | **Quem já usa o app entra pelo Perfil**, em "Personalizar meu plano", com os passos preenchidos. Nada é regenerado sozinho. | 3 |
| 12 | **"Casa sem equipamento" não é oferecida**, porque o Banco ainda não tem exercícios que bastem para ela (ADR-0030). | 1 |

**O que é enviado, o que volta e o que é gravado.**

- **Enviado ao Motor:** biometria, objetivo, nível de atividade e a rotina, com o horário de treino dos dias da rotina.
- **Volta:** o Plano e os avisos.
- **Gravado no Usuário:** biometria, o objetivo pedido, `rotina_informada` (sem o horário de treino) e `rotina_treino` (horário e duração).
- **Gravado no Plano:** o conteúdo e `rotina_informada`, o instantâneo do que o Motor recebeu.

O horário de treino é opcional. A duração, que a Rotina de treino exige, começa com o tempo por treino escolhido e pode mudar na Semana.

**A barra de progresso conta os passos que existem.** O total vem da lista de passos: 6 no PR 1, 8 no PR 2 e 9 no PR 3. O passo pulado continua no total, e a contagem salta de "Passo 3" para "Passo 5": assim o total não muda enquanto a pessoa responde.

**Consequências.**

- Schema, IndexedDB, `DB_VERSION`, enums e versão do backup não mudam. O Motor não muda, e sem rotina os Planos são os de antes.
- **Até o PR 2, restrições e suplementos não são perguntados** e ficam ausentes: o cardápio pode ter whey, como antes.
- Quem escolhe zero dias grava a rotina sem os dados de treino. O Perfil mostra então os padrões do Motor (60 min, intermediário, academia).
- O formulário "Novo plano" continua como está para quem já tem Plano.
- O ADR-0021 deixou o onboarding em aberto e só é fechado no fim da fase 5.

**Rejeitamos** guardar o rascunho no aparelho, um formulário único com todas as perguntas, esconder opções de menores de 18 anos (a regra ficaria em dois lugares) e perguntar áreas de foco do corpo, que o Motor não usa.
