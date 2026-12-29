# Rotina de treino fica fora do Plano imutável

> Status: aceita em parte (fase 4 da remodelagem, tela Semana): horário e duração do treino por dia da semana. Dias, experiência, local, fator de atividade, Perfis de Dia e consentimento continuam em aberto para o novo onboarding (ver "Decisão da fase 4" no fim). Revisa parcialmente [ADR-0003](0003-plano-imutavel-registro-mutavel.md): remove "dias/horários de treino" da lista de mudanças que forçam um novo Plano.

[ADR-0003](0003-plano-imutavel-registro-mutavel.md) lista "dias/horários de treino" entre os números-base cuja mudança cria um novo Plano. O novo onboarding coleta uma rotina de treino explícita (dias da semana, tempo por treino, experiência e local), e a vida real da pessoa disciplinada e com pouco tempo, que é o público do produto, muda isso com frequência: um mês trocam-se os dias, no outro o local. Se cada ajuste abrir um Plano novo, o histórico de "eras" se fragmenta em capítulos que não correspondem a nenhuma mudança de fase da pessoa, e métricas por fase (aderência média num cutting, por exemplo) passam a ser cortadas por mudanças que não alteram meta calórica nem macros.

**Decisão proposta.** Passam a compor o Plano, e por isso continuam imutáveis, o objetivo declarado, a meta calórica, os macros, as restrições alimentares e a meta de hidratação. A **Rotina de treino** (dias da semana, tempo por treino, experiência, local) passa a ser um registro mutável do Usuário, fora do Plano: editável a qualquer momento, sem arquivar o Plano atual. A razão que sustenta a imutabilidade em ADR-0003 ("o histórico de Registros de um Plano é sempre calculável com os mesmos parâmetros-base") continua valendo, porque a Rotina não entra no cálculo de meta e macros. A UI diz isso na tela de rotina do onboarding: "dias, tempo e local podem mudar quando você quiser, sem criar um plano novo".

**O que fica em aberto e precisa de decisão antes de implementar.** Hoje o fator de atividade não depende dos dias de treino (o Usuário o escolhe no onboarding); a decisão de passar a depender fica para a fase do Motor, com revisão de nutricionista. Se passar, é preciso decidir se o fator é congelado no momento da geração (a meta continua imutável, mas a Rotina pode divergir dela) ou se mudar o número de dias além de um limite sugere ao Usuário gerar um novo Plano. Os Perfis de Dia de [ADR-0012](0012-refeicoes-por-perfil-de-dia.md) ligam horários de refeição a dias de treino; é preciso decidir se o perfil de cada dia passa a ser derivado da Rotina em tempo de leitura ou se continua guardado no Plano. Por fim, o consentimento de dados de saúde coletado no onboarding (passo 7) precisa de um campo persistido, com data e versão do texto, que ainda não existe no schema de [ADR-0006](0006-indexeddb-schema-final-desde-o-inicio.md); isso merece uma decisão própria.

Rejeitamos manter a regra de ADR-0003 como está porque ela força o usuário a escolher entre ajustar a rotina e preservar o histórico, e rejeitamos tornar o Plano inteiro mutável porque isso destruiria a confiabilidade das métricas por fase.

## Decisão da fase 4 (tela Semana)

A Semana mostra o horário e a duração de cada treino, então a parte da Rotina que ela precisa entra agora; o resto espera o onboarding.

- **Campos.** A Rotina de treino é um campo **opcional** `rotina_treino` do Usuário, mutável, sem histórico de versões: uma entrada por dia da semana com `horario` ("HH:MM") e `duracao_min`. A duração é por dia porque cada sessão tem o seu tamanho. Horário e duração são planejamento, não entram na Aderência.
- **Dias vêm do Plano.** As sessões do Plano são presas ao dia da semana e o Plano é imutável; mover uma sessão de dia mexeria no Motor de Geração. Nesta fase os dias de treino são os das sessões do Plano vigente e não se editam: a Rotina só guarda horário e duração desses dias, e uma entrada de dia sem sessão é ignorada na leitura (o Plano pode mudar sem que a Rotina quebre).
- **Experiência e local** ficam para o onboarding.
- **O Motor de Geração não lê a Rotina.** As questões abertas acima (fator de atividade congelado ou não, Perfis de Dia derivados da Rotina) só existem quando os dias forem editáveis, e continuam em aberto.
- **Sem valor padrão.** Quem já tem Plano e não tem Rotina vê o treino sem horário e sem duração. Horário e duração são definidos no painel "Horário do treino", aberto ao tocar no treino na Semana, e valem para todas as semanas daquele dia.
- **Migração.** O campo é opcional no schema: Usuários gravados antes continuam válidos, nada é reescrito.

## Revisão pelo ADR-0032

O trecho "dias, tempo e local podem mudar quando você quiser, sem criar um plano novo" deixa de valer, porque a divisão de treino passou a morar no Plano (ADR-0030). No lugar dele:

> Mudar dias, tempo, experiência ou local oferece um Plano novo, sem forçar. Quem prefere manter fica com o Plano atual como está. Horário e duração de cada treino continuam mudando à vontade, sem Plano novo.

- **A oferta entra no PR B do [ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md).** Até ela existir, o app não tem tela para mudar dias, tempo, experiência ou local, e nada é oferecido.
- **Horário de treino:** `rotina_treino` continua sendo a única fonte. Quando há Rotina informada, o horário é juntado a ela na hora de gerar, e só assim o Motor o recebe. Sem Rotina informada, o Motor continua sem ler a Rotina de treino.
