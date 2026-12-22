# Atividade livre: entidade própria, fora do Plano e da Aderência

> Status: aceita. Complementa o [ADR-0021](0021-rotina-de-treino-fora-do-plano-imutavel.md) (o que muda fora do Plano imutável) e respeita o [ADR-0003](0003-plano-imutavel-registro-mutavel.md) (o Plano não é editado no lugar).

A tela Semana da remodelagem v2 ([ADR-0022](0022-camada-ui-e-remodelagem-em-fases.md)) tem "Adicionar atividade": a pessoa marca uma corrida, um futebol ou um jiu-jítsu fora do que o Plano prescreve, num dia e hora, com duração. O domínio não tinha onde guardar isso. O Plano é imutável, e acrescentar uma sessão a ele criaria um Plano novo a cada corrida; o Registro de Aderência mede o cumprimento do Plano, e uma atividade que o Plano não pediu não é cumprimento de nada.

**Decisão.** A **Atividade livre** é uma entidade própria da Camada de Persistência ([ADR-0007](0007-camada-de-persistencia-abstraida.md)), com store próprio `atividades_livres` e índice `[usuario_id, data]`:

- `id`, `usuario_id` ([ADR-0006](0006-indexeddb-schema-final-desde-o-inicio.md)), `data` (ISODate), `horario` ("HH:MM"), `duracao_min` (inteiro, 1 a 600), `criado_em` e `editado_em` (nulo até a primeira edição, padrão de [ADR-0008](0008-dois-carimbos-de-tempo-no-registro.md));
- `tipo` é uma união discriminada, como a Repetição de [ADR-0009](0009-repeticao-uniao-discriminada-nao-string.md): Jiu-jítsu, Corrida, Caminhada, Futebol e Natação são fixos; **Outra** exige um `nome` de 1 a 40 caracteres;
- **sem `plano_id`**: a atividade não pertence a Plano nenhum e sobrevive à troca de Plano.

**Fora da Aderência.** A atividade livre não entra na proporção de refeições, na sequência de dias, no "dia cumprido" nem em nenhuma métrica por fase. Também não tem estado "realizada" no v1: é um fato declarado pela pessoa, no passado ou no futuro. A UI diz isso no painel: "Aparece na Semana e não altera o seu Plano nem as metas".

**Ponto único, editável e apagável.** Cada atividade é um único dia; não há recorrência (ideia registrada em `docs/ideias.md`). Pode ser editada a qualquer momento e apagada de fato, ao contrário do RegistroDePeso ([ADR-0018](0018-progresso-de-peso-entidade-propria.md)): ela não protege contra autoengano, é planejamento. Qualquer data é aceita, passada ou futura, sem limite (mesma razão de [ADR-0015](0015-navegacao-temporal-registro-retroativo.md): `editado_em` guarda quando a edição aconteceu).

**Migração.** O banco passa da versão 2 para a 3 com um bloco `oldVersion < 3` que só cria o store e o índice; nenhum dado existente é lido ou reescrito. IndexedDB não volta de versão: um código antigo (v2) não abre um banco já na v3. Por isso o rollback desta mudança é **para frente**: reverte-se a UI e mantém-se `DB_VERSION = 3` com o bloco de criação; o store vazio é inofensivo. A conexão aberta fecha-se ao receber `versionchange`, para que uma aba antiga não trave a atualização.

**JJ.** O jiu-jítsu passa a ser registrado só como atividade livre do tipo Jiu-jítsu. O botão "Jiu-jitsu concluído" sai da Hoje e de /dia/:data. `SessaoTreino.tem_jj` e `RegistroDeAderencia.jj_realizado` ficam no schema e no Motor, sem migração: o Motor segue gravando `tem_jj` (que nada lê), e `jj_realizado` nasce `null` e não é mais gravado. Registros antigos continuam sendo lidos: o painel do dia no Calendário e o Histórico mostram "Feito/Não feito" ou "sim/não" para `true`/`false` e escondem a linha quando o valor é `null`. Nenhuma métrica de Aderência (dia cumprido, sequência, nível do dia) usava o JJ, então nenhuma muda. A unificação foi fechada no [ADR-0024](0024-jiu-jitsu-unificado-na-atividade-livre.md): `tem_jj` e `jj_realizado` viram legado, o Motor grava `tem_jj = false`, e Registros antigos com `jj_realizado = true` aparecem em /dia/:data por um adaptador de leitura.

Rejeitamos guardar a atividade dentro do Registro de Aderência (ela não é aderência, e o Registro é preso a um Plano por `plano_id`) e rejeitamos acrescentá-la ao Plano (cada atividade criaria um Plano novo, fragmentando o histórico pelo mesmo motivo que o ADR-0021 descreve).
