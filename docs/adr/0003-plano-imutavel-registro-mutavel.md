# O Plano é imutável; escolhas diárias ficam no Registro de Aderência

Qualquer mudança nos números-base do Plano (meta calórica, macros, objetivo declarado, dias/horários de treino, restrições) cria um novo Plano — o atual é arquivado e um novo começa com data de hoje. Escolhas dentro do que o Plano já oferece (qual Opção de Refeição foi seguida, quais exercícios foram feitos) ficam exclusivamente no Registro de Aderência daquele dia e nunca tocam no Plano.

Essa separação garante que o histórico de Registros de um Plano seja sempre calculável com os mesmos parâmetros-base, e que métricas por fase (ex: "aderência média no cutting de junho") sejam confiáveis.

**Nota ([ADR-0032](0032-rotina-informada-gravada-e-oferta-de-plano-novo.md)):** o Plano ganha um campo opcional, `rotina_informada`: a rotina que o gerou, gravada na criação e nunca alterada. Planos existentes não o recebem.
