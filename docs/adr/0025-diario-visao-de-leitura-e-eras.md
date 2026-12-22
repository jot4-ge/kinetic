# O Diário como visão de leitura; Eras no lugar do Histórico por Plano

> Status: aceita. Fecha o que o [ADR-0024](0024-jiu-jitsu-unificado-na-atividade-livre.md) deixou para o Diário (item 5), respeita o [ADR-0023](0023-atividade-livre-entidade-propria-fora-do-plano.md) (Atividade livre fora da Aderência), o [ADR-0018](0018-progresso-de-peso-entidade-propria.md) (no máximo uma pesagem por dia) e o [ADR-0015](0015-navegacao-temporal-registro-retroativo.md) (hoje tem URL canônica). Faz parte da fase 6 de [ADR-0022](0022-camada-ui-e-remodelagem-em-fases.md).

Até aqui o segundo nível do Perfil era o Histórico: `/historico` listava os Planos como eras, e `/historico/:planoId` listava os dias registrados de um Plano, com o indicador de três pontos do Calendário. Esses dias mostravam só o Registro de Aderência: nem as Atividades livres, nem o jiu-jítsu de Registro antigo, nem a pesagem do dia. O ADR-0024 adiou para o Diário mostrar tudo isso junto, para não refazer o Histórico duas vezes.

**Decisão.**

1. **O Diário é uma visão de leitura, não uma entidade.** É a tela `/diario`: os dias do Usuário, do mais recente ao mais antigo, agrupados por mês e marcados pelas eras. Uma função pura (`montarDiario`) junta, por data, o que já existe: o Registro de Aderência (refeições, treino, água), as Atividades livres, o jiu-jítsu de Registro antigo (o adaptador `atividadesDoDia` do ADR-0024, "Jiu-jítsu · registro anterior", sem horário e sem ação) e a pesagem do dia. O Diário não grava nada e não cria campo nenhum.
2. **Leitura por mês, sem consulta por dia.** Cada mês aberto custa três leituras por período (`registros`, `atividades` e `pesos`, `listarPorPeriodo`); os Planos são lidos uma vez, e o banco de exercícios uma vez (para o grupo muscular do treino). O mês anterior é lido quando a lista chega ao fim (ou pelo botão "Carregar <mês>"), até o início da jornada.
3. **Atividade livre e peso são só informação.** Aparecem em chips; não entram na aderência, na sequência nem nas métricas (ADR-0023).
4. **A % do dia é a aderência de refeições** (`aderencia-core`), a mesma do Calendário e do Progresso. Os três pilares (refeições, treino, água) ficam no anel do dia, com a regra da Constância do Progresso. Não existe métrica composta.
5. **A era de cada dia** vem do `plano_id` do Registro; sem Registro, da vigência (`planoVigenteEm`). Como o `fim` de um Plano arquivado é o dia em que o seguinte começa, a tela exibe como fim da era a véspera da era seguinte; o dado não muda.
6. **Dias sem Registro** aparecem como "sem registro", sem porcentagem; três ou mais seguidos viram uma linha só, que não é link. Dias futuros e anteriores ao início da jornada não aparecem.
7. **Rotas.** `/diario`, `/diario?era=<planoId>` (o Diário limitado à vigência da era; id desconhecido vale o Diário inteiro) e `/eras`. `/historico` redireciona para `/eras`, e `/historico/:planoId` para `/diario?era=:planoId`, para não quebrar links nem o PWA instalado. O Calendário aceita `?mes=AAAA-MM`. Todas acendem Perfil na navegação quando abertas a partir dele.
8. **Voltar pela origem.** Quem abre um segundo nível passa `{ origem }` no state da navegação e, opcionalmente, `retorno`: o caminho com a busca e o state de quem abriu, para a cadeia Eras → Diário da era → dia → Diário → Eras. O retorno só vale para caminhos internos de uma lista conhecida; qualquer outra coisa cai no padrão. Sem state (link direto, PWA), valem os padrões: Diário e Eras voltam ao Perfil, Calendário e dia à Semana. O dia aberto pelo Calendário volta ao Calendário.
9. **A tela de registros por Plano sai de uso.** "Ver no Diário", em cada era, a substitui.
10. **Calendário v2.** O painel do dia mostra refeições, treino e água; perde o checklist e a linha de jiu-jítsu antigo, que continuam em `/dia/:data` (e o jiu-jítsu antigo no Diário).

**Consequências.** O cabeçalho antigo fica só no onboarding. `PlanoRegistrosPage`, `HistoricoPage`, `IndicadorAderencia`, `EstadoVazio`, `Calendario.tsx` e seus CSS ficam sem uso; a remoção fica para um PR próprio, com aprovação. (Feita na limpeza pós-fase 6, com o `ThemeToggle`, o `BotaoIcone` e o CSS sem uso; as rotas `/historico` seguem redirecionando.) Nenhum dado, schema ou store muda.

Rejeitamos guardar um "dia do diário" persistido (duplicaria o Registro e a Atividade livre) e rejeitamos uma consulta por dia (centenas de leituras numa jornada longa).
