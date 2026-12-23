# A Camada de Persistência é abstraída do restante da aplicação

Nenhuma parte da aplicação (lógica de negócio, Motor de Geração, componentes de UI) acessa IndexedDB ou APIs de backend diretamente. Toda leitura e escrita passa pela Camada de Persistência, que expõe uma interface de repositório agnóstica ao storage subjacente. Quando o backend for introduzido, somente a implementação da Camada de Persistência muda — o resto da aplicação não sabe nem precisa saber que a troca aconteceu.

> Nota ([ADR-0026](0026-backup-exportar-e-importar-json.md)): a Camada ganha `backup` — `lerTudo` (leitura dos objetos crus do Usuário, numa transação de leitura) e `substituirTudo` (esvazia e grava as cinco stores do Usuário numa transação só). É a primeira operação sobre várias stores; continua atrás da mesma interface.
