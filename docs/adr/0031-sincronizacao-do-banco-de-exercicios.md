# O Banco de exercícios é sincronizado a cada abertura do app

> Status: proposta (29/12/2026). As decisões abaixo foram aprovadas pelo dono do projeto; o ADR passa a "aceita" por decisão dele. Vem do plano de PRs do [ADR-0030](0030-divisao-de-treino-nasce-da-rotina.md). Respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (o Plano não muda) e o [ADR-0026](0026-backup-exportar-e-importar-json.md) (o backup não leva o Banco).

O aparelho só recebia a lista de exercícios na primeira abertura. Um exercício novo, ou um nome corrigido, não chegaria a quem já usa o app. O Plano guarda só o id do exercício: nome, séries, repetições e grupos são lidos da store `exercicios` na hora de mostrar, inclusive em dias passados e em Planos arquivados.

**Decisões:**

1. **Roda a cada abertura**, antes da primeira tela, sem rede: o Banco vem dentro do app. Não roda de novo depois de importar um backup, porque a importação não toca na store de exercícios.
2. **Adiciona por id o que falta e, no que já existe, corrige só o nome.** Séries, repetições e grupos gravados nunca mudam: mudá-los trocaria a prescrição que um Plano antigo mostra.
3. **Prescrição nova pede id novo, e o id antigo nunca sai do Banco.** Um teste congela id, séries, repetições e grupos dos 43 exercícios atuais (`exercicios.golden.json`). Ele aceita exercício novo e falha se um dos 43 sumir ou mudar de prescrição.
4. **O nome só pode ser corrigido, nunca virar outro exercício.** A correção aparece também no passado. O teste não cobre o nome, então isso depende de revisão.
5. **Nunca apaga**, não toca em id que não está no Banco e não abre as stores de Usuário, Planos, Registros, pesos e atividades.
6. **Tudo ou nada, numa transação.** Sem diferença, nada é gravado. Duas abas abrindo juntas entram em fila, e a segunda não encontra o que gravar.
7. **Se falhar com a store já preenchida, o app abre** com o que tem, registra o erro no console e tenta na próxima abertura. Na primeira abertura, sem nenhum exercício, continua sendo erro.
8. **Não há versão do catálogo guardada.** Comparar o conteúdo dispensa a versão e corrige também uma store incompleta. Schema e `DB_VERSION` não mudam.

**Limite conhecido.** Quando o id do Plano não está na store, o app não tem o nome nem as séries do exercício. Pode acontecer com um backup de um app mais novo, até este app ser atualizado. Desde o PR 4d, o cartão de treino avisa quantos exercícios não aparecem e pede para atualizar o app; se faltarem todos, a Semana mostra "Treino · exercícios indisponíveis". O treino continua contando e pode ser concluído, ao contrário da sessão vazia (ADR-0030).

**Exercícios criados pelo usuário não existem hoje.** Tudo o que está na store veio do Banco, e por isso o id basta para saber o que é do catálogo. Se um dia existirem, precisarão de uma marca ou de outra store, com ADR próprio.

**Rejeitamos** só adicionar (um nome como "Panturrilha em pé (carga máxima)" nunca seria corrigido em quem já usa), atualizar todos os campos (muda a prescrição de Planos antigos), juntar o Banco à store na leitura (a store ficaria desatualizada) e guardar a versão no `localStorage` (um segundo estado, que pode divergir do banco).
