# A rotina informada é gravada, e mudá-la oferece um Plano novo

> Status: aceita (29/12/2026). Emenda o [ADR-0021](0021-rotina-de-treino-fora-do-plano-imutavel.md) (dias, tempo, experiência e local). Estende o [ADR-0029](0029-molde-nasce-da-rotina-informada.md) e o [ADR-0030](0030-divisao-de-treino-nasce-da-rotina.md). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (Plano imutável), o [ADR-0005](0005-motor-deterministico-sem-ia.md) (Motor determinístico) e o [ADR-0026](0026-backup-exportar-e-importar-json.md) (backup).

O Motor aceita a rotina da pessoa (dias, tempo, nível, local, refeições, restrições e suplementos), mas o app não a guardava. Sem isso, o app não consegue gerar outro Plano com a mesma rotina nem perceber que ela mudou desde o Plano atual.

**Decisões.** A coluna PR diz onde cada uma é implementada.

| # | Decisão | PR |
|---|---|---|
| 1 | **Rotina desejada no Usuário.** Campo opcional `rotina_informada`, mutável: o que a pessoa quer agora. | A |
| 2 | **Instantâneo no Plano.** Campo opcional `rotina_informada`, gravado na criação e nunca alterado: a rotina que gerou aquele Plano. Entra na mesma gravação do Plano, então os dois não divergem. O Motor não o escreve. | A |
| 3 | **Ausente significa "não informada".** Nada é preenchido em quem já usa o app. Sem rotina, o Plano gerado é o de antes, campo a campo. | A |
| 4 | **O horário de treino tem uma fonte só:** `rotina_treino` (ADR-0021). A rotina desejada não o repete; ele é juntado na hora de gerar, só para os dias de treino da rotina, e fica no instantâneo. | A |
| 5 | **Valor inválido é recusado antes de gravar**, no Usuário e no Plano. Gravado, ele faria a leitura falhar e o app não abriria. | A |
| 6 | **Gerar outro Plano preserva o que é do Usuário:** a rotina desejada e a Rotina de treino. | A |
| 7 | **Mudar a rotina oferece um Plano novo, sem forçar.** Contam dias, tempo, experiência, local, restrições, suplementos, Refeição Livre, número de refeições, acordar, dormir e horários editados das refeições. Horário e duração do treino não contam. | B |
| 8 | **A pergunta aparece ao salvar a mudança:** "Gerar plano novo" ou "Manter o atual". Quem mantém vê um convite no Perfil enquanto houver diferença. | B |
| 9 | **A diferença é calculada, nunca gravada.** O mesmo vale para os avisos da geração (ADR-0029). | A (avisos), B (diferença) |
| 10 | **O editor da rotina, no Perfil, só aparece para quem já tem rotina informada.** | B |
| 11 | **As versões não mudam.** `DB_VERSION` continua 3 e o backup continua no formato 1. | A |
| 12 | **Restrições e suplementos ficam no aparelho e no arquivo de backup.** Não saem para nenhum serviço na Camada 1. | A |

**Valor novo exige ADR e versão nova do backup.** Vale para tempo, nível, local e restrições, e para as outras listas fechadas da rotina: número de refeições, refeições com horário editado e o máximo de Refeições Livres. Um app antigo não lê um objeto com valor que não conhece: o backup seria recusado como "danificado", quando o certo é pedir a atualização. Campo novo e opcional não precisa disso: o app antigo o ignora.

**O que o schema confere.** Cada valor, sozinho: formato dos horários, listas fechadas, dias sem repetição. O que depende de mais de um campo (12 horas entre acordar e dormir, treino dentro desse período) continua no Motor, que recusa a rotina antes de qualquer gravação (ADR-0029).

**Backup.** Os campos entram sozinhos, porque a exportação lê os objetos como estão.

| Situação | Resultado |
|---|---|
| Backup antigo no app novo | Importa. Fica sem rotina informada. |
| Backup novo no app novo | Ida e volta idêntica. |
| Campo desconhecido na rotina | Importa e preserva, até o objeto ser salvo de novo. |
| Backup novo em app antigo | Importa e funciona, mas a rotina some quando o app antigo salvar o Usuário ou arquivar o Plano. |
| Valor inválido num campo conhecido | Recusa: "O backup está danificado ou incompleto." |

**Como a diferença é calculada** (`compararRotinas`, em `src/dominio`):

- Formas equivalentes são iguais: a ordem dos dias e das restrições, lista vazia e campo ausente, treino ausente e 60 min, intermediário, academia, Refeição Livre sem refeição e no almoço.
- **Suplementos ausentes equivalem aos dois ligados**, porque é assim que o Motor os trata (ADR-0029). Um teste garante que rotinas consideradas iguais geram o mesmo Plano.
- Plano sem instantâneo, com rotina desejada, é um motivo próprio: "O plano atual foi feito sem a sua rotina."
- Versão nova do Motor não é diferença.

**Como a oferta funciona:**

- **A mudança é gravada antes da pergunta.** Fechar o painel vale como "Manter o atual", que não grava nada.
- **"Gerar plano novo" abre o formulário de sempre**, com o resumo da rotina, que vai para o Motor. O Plano atual só é arquivado na confirmação.
- **O período acordado é conferido antes de gerar.** A Semana aceita qualquer horário de treino, e o Motor recusa o que cai fora do período entre acordar e dormir. O app diz qual treino ajustar.
- **O convite é um só**, no cartão "Plano atual", com o motivo do peso (ADR-0018) e o da rotina.
- **O aviso do backup cita as restrições** para quem tem rotina informada, no Usuário ou em algum Plano. O arquivo é um JSON legível, sem senha.
- **"Casa sem equipamento" só aparece no editor para quem já a informou**, porque o Banco ainda não tem exercícios que bastem para ela (ADR-0030).

**Consequências.**

- **Quem já usa o app não tem caminho para informar a rotina até a fase 5.** O editor só aparece para quem já tem uma, e hoje ninguém tem. O onboarding da fase 5 precisa de um ponto de entrada para essas pessoas, e não só para o primeiro uso.
- Cada Era passa a guardar a rotina que a gerou. **As restrições ficam também nos Planos arquivados:** tirar uma restrição hoje não a apaga dos anteriores, e o app não apaga Planos.
- Um app anterior a este ADR descarta os campos ao salvar o Usuário ou arquivar o Plano. Metas, cardápio, treino e registros não são afetados.
- Quem mantém o Plano depois de mudar uma restrição continua com o cardápio antigo, e o convite diz isso, sem alegação de saúde nem garantia para alérgicos.
- O pré-treino do Plano atual fica no horário antigo quando só o horário do treino muda.
- Restrições podem revelar algo sobre a saúde. Antes da nuvem (Camada 2) é preciso decidir consentimento, quem vê e como apagar. O consentimento continua em aberto para o onboarding da fase 5.

**Rejeitamos** guardar as duas rotinas no Usuário (Plano e instantâneo em gravações separadas podem divergir), criar uma store de rotinas (sobe a versão do banco e do backup por um histórico que ninguém pediu), subir o backup para o formato 2 agora (nenhum backup novo abriria em app antigo, nem o de quem não tem rotina), regenerar o Plano sozinho quando a rotina muda (contraria o ADR-0003) e gravar um "não perguntar de novo" (o convite some quando a diferença some).
