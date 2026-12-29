# Kinetic

App de acompanhamento de rotina personalizada: exibe o Plano do usuário (o que fazer), registra Aderência diária (o que foi feito), e usa Progresso de peso como sinal de validação.

## Identidade visual

O produto se chama **Kinetic** (conceito greco-romano: ordem + movimento; paleta ouro + azul-egeu, em dois temas de mesmo peso: Pedra e Negro). A fonte da verdade para toda decisão visual — cores, tipografia, logo, imagens, componentes — é [`docs/brand.md`](docs/brand.md); decisão registrada em ADR-0020, que revisa parcialmente o ADR-0013. Os design tokens atuais estão em `src/styles/theme.css`; a migração para a identidade v2 segue o ADR-0022. O que não está definido no brand book é decisão pendente do dono do projeto.

O princípio de expressão é **voz contida, visual expressivo** (ADR-0016, revisado parcialmente pelo ADR-0020): a copy é enxuta, e a ornamentação greco-romana fica concentrada no ambiente — Hero, Frontão e Medalha — em vez de espalhada pelos cartões. O limite inegociável continua: ornamento sobre os dados (macros, kcal, números, listas) é proibido; os dados ficam sempre limpos.

## Linguagem

**Plano**:
O programa personalizado completo de dieta, treino e hidratação que um Usuário segue. Define "as regras do jogo" de um período: meta calórica, macros, objetivo declarado, dias de treino, restrições. Existe como estrutura de dados. Qualquer mudança nesses números-base encerra o Plano atual (arquiva) e inicia um novo — não é editado no lugar. O Plano contém múltiplos Perfis de Dia de refeição — um conjunto de Refeições específico para cada padrão de dia da semana.
_Evitar_: programa, rotina, protocolo

**Plano Ativo**:
O Plano vigente do Usuário. Apenas um por Usuário em qualquer momento. Tem data de início; sem data de fim até ser arquivado.
_Evitar_: plano atual, plano em curso

**Plano Arquivado**:
Um Plano que já foi substituído. Mantém sua data de início e data de arquivamento, e todos os Registros de Aderência gerados durante sua vigência permanecem vinculados a ele. Consultável como histórico.
_Evitar_: plano antigo, plano inativo, plano descartado

**Período de Vigência**:
O intervalo de datas durante o qual um Plano foi (ou é) o Plano Ativo do Usuário. Definido por data de início e, para Planos Arquivados, data de arquivamento.
_Evitar_: duração, período do plano

**Era**:
Nome de **apresentação** de um Plano nas telas Eras e Diário (ADR-0025) — cada Plano é um capítulo numerado da jornada do Usuário. Não é uma entidade nova: não existe no domínio, na persistência nem em nenhum tipo; é só como a UI chama um Plano quando o exibe como história vivida. A numeração é cronológica (era 1 = o Plano mais antigo) e não muda quando um novo Plano é criado.
_Evitar_: usar "Era" fora da UI (Eras, Diário) — em domínio, dados e código de motor, é Plano

**Diário**:
Uma **visão** (tela `/diario`), não uma entidade: a lista dos dias do Usuário, do mais recente ao mais antigo, agrupada por mês e marcada pelas Eras. Para cada dia junta o que já existe — o Registro de Aderência (refeições, treino, água), as Atividades livres, o JJ de Registro antigo (adaptador do ADR-0024) e a pesagem do dia — sem gravar nada e sem dado próprio (ADR-0025).
_Evitar_: "diário" como sinônimo de Registro de Aderência (um Registro é um dia; o Diário é a tela que lista os dias)

**Backup**:
Um **arquivo JSON** com todo o conteúdo do Usuário (o Usuário com a Rotina de treino e a Rotina informada, os Planos, os Registros de Aderência, os pesos e as Atividades livres), exportado e importado no próprio aparelho. Importar **substitui tudo**, depois de um resumo e de uma confirmação; não mescla. **Preserva o estado do banco** como está, inclusive Registros de Aderência duplicados na mesma data ou sem Plano correspondente (estes com aviso), e o formato rejeita só o que o app não suporta. Não leva o banco de exercícios nem o tema (ADR-0026).
_Evitar_: "sincronizar" (não há nuvem na Camada 1) e "restaurar parte" (o backup é sempre o conjunto inteiro)

**Usuário**:
A pessoa que possui Planos e gera Registros de Aderência. Pode ter um Plano Ativo e múltiplos Planos Arquivados. É o dono do Plano — mas não necessariamente quem o criou ou quem tem permissão para editá-lo (ver ADR-0004).
_Evitar_: pessoa, atleta, cliente

**Motor de Geração**:
O componente que produz um Plano a partir das especificações do Usuário. Opera em duas etapas: (1) cálculo determinístico de meta calórica e macros via TMB (Mifflin-St Jeor) + fator de atividade + ajuste por objetivo; (2) seleção de itens do Banco de Opções que satisfazem esses números e as preferências do Usuário. Sem IA generativa — mesmos inputs sempre produzem o mesmo Plano. O Plano gerado contém exatamente uma OpcaoDeRefeicao por Refeição (por Perfil de Dia, a combinação que fecha a meta calórica dentro de uma faixa de 1% e, nela, a que menos falta deixa nos macros). Parâmetros de ajuste calórico e distribuição de macros documentados em ADR-0011; critério de escolha, em ADR-0027. O Plano grava o objetivo e a meta **efetivos**: menor de 18 anos em Cutting recebe Manutenção, e a meta nunca fica abaixo do piso de kcal (ADR-0029).
_Evitar_: gerador, algoritmo, calculadora de plano

**TMB** (Taxa Metabólica Basal):
O gasto calórico de repouso do Usuário, calculado pela fórmula Mifflin-St Jeor. Ponto de partida do cálculo de meta calórica do Motor de Geração.
_Evitar_: metabolismo basal, BMR

**Camada de Persistência**:
A abstração que isola "onde os dados moram" do restante da aplicação. Na Camada 1, usa IndexedDB local. Na Camada 2, será substituída por chamadas a um backend (provável Supabase) sem alterar lógica de negócio ou componentes. Toda leitura e escrita de dados passa por ela — nenhuma parte da aplicação acessa IndexedDB ou API diretamente. A Camada 2 (multi-usuário, login, sincronização) é escopo deliberadamente adiado para a V2 — a v1 inteira roda na Camada 1 (ADR-0017).
_Evitar_: storage, banco de dados, persistence layer

**Banco de Opções**:
Conjunto curado de Opções de Refeição e exercícios mantido manualmente (não gerado por algoritmo nem por IA). É a fonte de conteúdo que o Motor de Geração usa para popular o Plano após calcular os números-base. Os macros das Opções de Refeição são estimativas calculadas a partir da tabela TACO 4ª edição — pendentes de revisão manual pelo usuário (ver `.scratch/revisao-macros-banco/issue.md`).
_Evitar_: biblioteca, catálogo, base de dados de alimentos

**Perfil de Dia**:
Agrupamento de Refeições que se aplica a um ou mais dias da semana com o mesmo padrão alimentar. Um Plano contém múltiplos Perfis de Dia: a UI exibe o Perfil correspondente ao dia atual usando `resolverPerfilDia`. Simétrico ao conceito de SessaoTreino, que agrupa exercícios por dia de treino. Os Perfis nascem de um Molde. Os quatro Moldes padrão são CEDO (Seg/Qua/Qui), TERCA, SEXTA e FIM_DE_SEMANA (Sáb/Dom).
_Evitar_: cardápio do dia, template de dia, plano diário

**Molde**:
Quantas Refeições um dia tem, quando e com que nome: os dias a que se aplica e a lista de slots, cada um com tipo (café, lanche, principal, pré-treino, ceia), horário e as Opções permitidas, em ordem (ADR-0028). Diz o *quando*; o *o quê* está no Banco de Opções (`BANCO_REFEICOES`). O Motor de Geração recebe os Moldes, e o Plano guarda só o resultado, como Perfis de Dia. Os Moldes padrão são a rotina do primeiro usuário, não regra do produto: valem quando não há Rotina informada (ADR-0029).
_Evitar_: template, modelo de dia, grade

**Rotina informada**:
O que a pessoa diz sobre o próprio dia para o Motor montar os Moldes: dias e horários de treino, de 3 a 6 refeições, a que horas acorda e dorme, se quer Refeição Livre, em que dia e em qual refeição, o que evita (restrições), se usa whey e creatina, e quanto tempo, com que experiência e onde treina (ADR-0029, ADR-0030). É gravada em dois lugares, sempre opcional (ADR-0032): a **rotina desejada**, no Usuário, é o que a pessoa quer agora e pode mudar; o **instantâneo**, no Plano, é a rotina que o gerou e nunca muda. A desejada não guarda o horário de treino, que é da Rotina de treino e é juntado na hora de gerar. Sem ela, valem os Moldes padrão, o que só acontece no app atual.
_Evitar_: confundir com a Rotina de treino, que é só a agenda (horário e duração)

**Refeição**:
Um slot de alimentação com horário definido, pertencente a um Perfil de Dia (ex: Café da manhã às 07:00 no perfil CEDO; Café da manhã às 08:30 no perfil TERCA). Contém uma ou mais Opções de Refeição, cada uma com macros precisos. O Motor de Geração seleciona exatamente uma Opção por slot ao montar o Plano.
_Evitar_: refeição livre (ambíguo com Refeição Livre), meal

**Refeição Livre**:
Refeição em que a pessoa come o que quiser. É uma Opção do Banco sem ingredientes, com kcal e macros **estimados** (900 kcal), nunca escalada. Com Rotina informada, vem desligada; ligada, ocupa o almoço ou o jantar de um dia da semana, e o Motor de Geração ajusta as outras Refeições do dia. O filtro de restrições não vale para ela, e avisos próprios dizem quando as calorias do dia não cabem na meta ou quando a proteína estimada fica abaixo dela (ADR-0029). Nos Moldes padrão, é só uma das Opções do almoço do fim de semana.
_Evitar_: dia do lixo, refeição lixo

**Opção de Refeição**:
Uma combinação específica de alimentos dentro de uma Refeição. Cada Opção tem valores canônicos de kcal, proteína, carboidrato e gordura (kcal = 4P + 4C + 9G) e, no Banco, a lista de **restrições** que contém (lactose, glúten, oleaginosas, ovo, carne, suplemento). Quando a Rotina informada traz restrições, as Opções que as contêm não concorrem; isso ajuda a evitar, não é garantia para alérgicos (ADR-0029). Os **gramas da descrição são do alimento pronto, como é comido** (arroz cozido, carne grelhada), nunca cru, e os macros seguem a mesma base (ADR-0028, adendo).
_Evitar_: alternativa, variação

**SessaoTreino**:
A representação no Plano da sessão de musculação de um dia específico da semana. Contém SlotDeExercicio em sequência e a flag legada `tem_jj` (ADR-0024): nada a lê, o Motor a grava sempre `false`, e Planos antigos que a têm `true` ficam como estão. Com Rotina informada, as sessões vêm da **divisão de treino**, que depende do número de dias e de haver dias seguidos (ADR-0030); sem ela, são as cinco do preset. SessaoTreino é o dado estruturado — Treino é o ato de realizá-la.
_Evitar_: treino do dia, plano de treino diário, workout

**SlotDeExercicio**:
Uma posição dentro de uma SessaoTreino que contém uma ou mais OpcaoDeExercicio. O Usuário escolhe uma das opções ao logar. Simétrico ao conceito de Refeição (que agrupa OpcaoDeRefeicao).
_Evitar_: exercício do treino, linha de treino, movimento

**OpcaoDeExercicio**:
Um Exercício específico disponível como alternativa dentro de um SlotDeExercicio (ex: "Supino reto com barra" ou "Supino com halteres" quando não há barra disponível). O Usuário escolhe uma ao logar o treino. Simétrico ao conceito de Opção de Refeição.
_Evitar_: exercício alternativo, substituto, variação

**Exercicio**:
Um exercício de musculação no Banco de Opções, com nome, GrupoMuscular(es) que trabalha, número de séries e Repetição prescrita. A prescrição (séries e Repetição) é fixa no Banco — não varia por Plano neste momento.
_Evitar_: movimento, atividade, exercício (sem maiúscula, que pode ser genérico)

**GrupoMuscular**:
Conjunto fechado (enum) dos grupos musculares reconhecidos pelo sistema. Usado pelo Motor de Geração para montar divisões de treino (ex: ABC). Valores: Peito, Tríceps, Costas, Bíceps, Ombros, Quadríceps, Glúteo, Isquiotibiais, Panturrilha, Abdômen.
_Evitar_: músculo (isolado), categoria, grupo (genérico)

**Repetição**:
A prescrição de repetições de um Exercicio. União discriminada com cinco variantes cobrindo todos os casos do Banco de Opções: **Faixa** `{ min, max }` para "8~10"; **Fixo** `{ valor }` para "20"; **Falha** para "até a falha/máximo"; **Tempo** `{ min, max }` em segundos para "30~45s"; **Pirâmide** `{ sequencia: number[] }` para "21 (7+7+7)" ou "12→15→20". Nunca string livre.
_Evitar_: reps (string), "8~10" (string), repetições como texto

**Registro de Aderência**:
O registro de um Usuário para um dia específico. Contém Registros de Refeição, consumo de água, conclusão de Treino, o campo legado `jj_realizado` (ADR-0024) e itens de Checklist. Sempre vinculado ao Plano Ativo na data do registro. É "como o Usuário jogou aquele dia dentro das regras do Plano" — nunca modifica o Plano. Tem dois carimbos de tempo: `data` (data do dispositivo no momento da criação — imutável) e `editado_em` (timestamp da última modificação — atualizado a cada edição). Pode ser editado retroativamente; `editado_em` preserva quando a edição aconteceu de fato.
_Evitar_: log do dia, diário (o Diário é a tela que lista os Registros, não um Registro), entrada diária

**Registro de Refeição**:
O registro diário do usuário para uma Refeição. Tem um Status (Seguiu / Não Seguiu), opcionalmente qual Opção de Refeição foi seguida, e opcionalmente valores reais de macros que sobrescrevem os valores da Opção para aquele dia.
_Evitar_: log de refeição, entrada

**Status de Refeição**:
Estado binário de um Registro de Refeição: **Seguiu** (o usuário fez a Refeição conforme o Plano) ou **Não Seguiu** (o usuário não fez ou substituiu). Não existe estado intermediário — desvios são capturados pelos macros reais opcionais.
_Evitar_: parcialmente, seguiu parcialmente

**Aderência**:
Medida diária de quanto o usuário seguiu o Plano nos quatro eixos: Refeições, Água, Treino e Checklist. É o dado central que o app coleta.
_Evitar_: compliance, consistência, disciplina

**Progresso**:
Variação de peso (e futuramente medidas corporais) ao longo do tempo. Funciona como sinal de validação de que a Aderência está funcionando — não é o objetivo primário do logging.
_Evitar_: resultado, evolução, transformação

**Treino**:
Sessão de musculação na academia. Distinto de JJ. Parte do Plano semanal.
_Evitar_: workout, sessão de treino, exercício (para a sessão inteira)

**JJ**:
Sessão de jiu-jitsu. Atividade física distinta do Treino. A única fonte da verdade é a Atividade livre do tipo Jiu-jítsu (ADR-0023, ADR-0024): ela cobre o planejado (data futura) e o feito, e não conta na Aderência. Não é entrada do Motor de Geração. `SessaoTreino.tem_jj` e `RegistroDeAderencia.jj_realizado` são **legados**: ficam no schema para que dados antigos continuem válidos, e nada mais os grava com significado. Um Registro antigo com `jj_realizado = true` aparece em /dia/:data como "Jiu-jítsu · registro anterior" (só leitura), além do Calendário e do Histórico. JJ na Rotina de treino fica para o novo onboarding.
_Evitar_: treino de jiu-jitsu, arte marcial (no contexto do Plano)

**Rotina de treino**:
Horário e duração planejados do Treino em cada dia da semana em que o Plano tem uma SessaoTreino. Pertence ao Usuário (campo opcional `rotina_treino`), fica fora do Plano e é mutável a qualquer momento sem criar Plano novo (ADR-0021). Os dias de treino vêm do Plano; a Rotina só diz a que horas e por quanto tempo. É planejamento: não entra na Aderência. O Motor de Geração só recebe o horário, e só quando há Rotina informada (ADR-0032).
_Evitar_: agenda, horário do plano, programação

**Atividade livre**:
Atividade física declarada pelo Usuário fora do que o Plano prescreve (Jiu-jítsu, Corrida, Caminhada, Futebol, Natação ou Outra, com nome), num dia e hora, com duração. Entidade própria, sem vínculo com Plano nem com Registro de Aderência: não conta na Aderência e não altera o Plano nem as metas (ADR-0023). Ponto único, editável e apagável.
_Evitar_: atividade extra, treino extra, evento

**Meta de Hidratação**:
O volume diário de água definido pelo Plano, calculado como 35 ml por kg de peso corporal. Valor fixo ao longo da Vigência do Plano — não varia por dia de treino ou JJ (ADR-0010). Armazenado em `meta_agua_diaria_ml`. O usuário registra o consumo real em `RegistroDeAderencia.agua_consumida_ml`.
_Evitar_: meta de água (ambíguo com "objetivo de água"), hidratação diária (sem âncora no Plano)

**Checklist**:
Lista de tarefas diárias de aderência que não pertencem a uma Refeição, Treino ou registro de Água. Marcável por dia. Quatro itens padrão aprovados como produto em `src/banco-opcoes/checklist.ts`: beber toda a água do dia, dormir pelo menos 7 horas, não pular nenhuma refeição, tomar creatina e vitaminas.
_Evitar_: tarefas, to-do, itens do dia
