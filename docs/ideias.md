# Ideias

Notas leves de direções candidatas para fases futuras. **Não são decisões
tomadas** — para decisões, ver `docs/adr/`; para trabalho acionável já triado,
ver `.scratch/<slug>/`. Uma ideia aqui pode virar ADR + issue quando for
priorizada, ou ser descartada. Registrar não é comprometer.

---

## Ritmo esperado do dia na tela Hoje ("adiantado" / "atrasado")

A referência de design da Hoje (fase 3 da remodelagem, ADR-0022) mostra no
`Arco` de calorias uma marca de **ritmo esperado** e uma etiqueta ADIANTADO. Ficou
fora do v1 porque o domínio não define "ritmo": é uma regra de produto nova. A
proposta da auditoria da fase 3, para decidir com ADR:

- **Ritmo esperado** = kcal das refeições previstas com horário até agora ÷ kcal
  previstas no dia inteiro, em [0, 1]. Usa só `Refeicao.horario` e as macros das
  Opções; nenhum campo novo. O `Arco` já aceita `ritmo` (0 a 1) e desenha a marca.
- **Consumo** = kcal das refeições com Seguiu (`macros_reais` quando houver) ÷
  meta calórica — o mesmo valor que o `Arco` já mostra.
- **Etiqueta:** consumo ≥ ritmo → ADIANTADO (ou NO RITMO, com uma tolerância a
  definir); consumo abaixo → ATRASADO. Sempre com texto, nunca só cor.

Questões para o ADR: a tolerância de NO RITMO; se refeição marcada antes do
horário conta como adiantada; se "atrasado" ajuda ou só pressiona (a voz do app
é contida, brand §3.1); e o que mostrar em dia passado (sem "agora").

---

## Retoque de ornamentação nas telas antigas

> Superado pelos [ADR-0020](adr/0020-identidade-visual-v2-ouro-e-azul-egeu.md) e
> [ADR-0022](adr/0022-camada-ui-e-remodelagem-em-fases.md): a remodelagem v2 refaz as telas.

---

## Modo "dados de demonstração" (popular e limpar sob demanda)

Várias telas só mostram o que sabem fazer com **histórico acumulado**: o
Histórico precisa de mais de um Plano para a timeline de eras existir, o
Calendário precisa de dias registrados com aderências variadas para os 3 níveis
do indicador aparecerem, e a tela "hoje" precisa de um Plano Ativo. Um banco
recém-criado não tem nada disso, então demonstrar ou verificar visualmente essas
telas hoje exige **semear dados à mão no IndexedDB** — foi o que aconteceu na
fase de refino do Histórico, importando os módulos da app pelo console para criar
3 Planos e 14 Registros.

O problema não é o trabalho de escrever o script: é que os dados de teste **caem
no mesmo banco do uso real**, sem marcador de origem, e depois precisam ser
identificados e removidos um a um. Deu certo naquela vez porque os ids semeados
eram sintéticos (`plano-1`, `reg-7`) e o app real usa `crypto.randomUUID()` — mas
isso é sorte de convenção, não uma garantia. Um registro de demonstração com id
real seria indistinguível de um registro verdadeiro.

Direções candidatas, nenhuma decidida:

- **Popular/limpar sob demanda**, com um par de ações explícitas (tela de Perfil,
  ou rota escondida em dev) que criam um conjunto fixo e determinístico e sabem
  desfazê-lo inteiro. O ponto forte é a limpeza ser garantida por construção.
- **Marcador de origem no dado** (ex: campo `origem: "demo"` nos tipos, ou um
  prefixo reservado de id), o que torna a remoção cirúrgica trivial e segura —
  mas encosta no domínio para servir a uma necessidade de ferramenta.
- **Banco separado** para demonstração: `openDb` já recebe o nome do banco (é o
  que os testes de integração usam), então um toggle poderia apontar a app para
  `rotina-sync-demo` e deixar o banco real intocado. É a opção que mais garante
  isolamento e a que menos toca o domínio; em troca, os dois mundos não se
  misturam nem quando isso seria útil.

A terceira parece a mais promissora justamente por já existir a costura
(`openDb(name)` + `CamadaDePersistencia` injetada, ADR-0007) — trocar o adapter é
uma mudança isolada por desenho.

> **Metade resolvida: a verificação visual das fases de UI.** Existe agora um
> harness de teste que injeta fixtures ricas sem tocar banco nenhum — não um
> banco separado, mas a ausência de banco:
>
> - `e2e/harness/adapter-memoria.ts` implementa a `CamadaDePersistencia` sobre
>   `Map`s. Não importa `openDb`, não abre IndexedDB, não escreve localStorage.
> - `e2e/harness/index.html` + `main-harness.tsx` são uma entrada Vite paralela.
>   `src/main.tsx` (que abre o banco) fica intocado, então não há flag de runtime
>   nem ramo condicional pelo qual uma fixture possa vazar para produção — o
>   bundle de produção não muda de hash com o harness presente.
> - O isolamento é **asserção, não comentário**: o teste "harness não abre banco
>   nenhum" exige `indexedDB.databases() === []` e `localStorage.length === 0`.
>   Trocar o adapter em memória por um real quebra a suíte.
>
> Isso encerra a parte "demonstrar/verificar telas que dependem de histórico
> acumulado" — que era o que tinha causado a semeadura manual no banco real.
>
> **O que resta da ideia** é o modo-demo para o **usuário final**: popular o app
> com dados ricos sob demanda para demonstrá-lo a outra pessoa, no navegador de
> verdade. O harness não serve a isso (vive só no ambiente de teste), e é para
> esse caso que as três direções acima continuam abertas — com a terceira ainda
> sendo a mais promissora, pelo mesmo motivo.

---

## Atividade livre recorrente ("repetir toda semana")

A Atividade livre (ADR-0023) é um ponto único: quem faz jiu-jítsu toda segunda,
quarta e sexta precisa adicioná-lo semana a semana. Uma recorrência simples
(dias da semana + horário + duração, com início e fim opcionais) resolveria,
mas abre questões que o design da Semana não cobre: editar "só esta" ou "todas",
apagar uma ocorrência, e como a série aparece no passado. Fica para quando o
uso mostrar que a repetição manual pesa.

---

## Motor desempatando por macros: o que ficou em aberto (ADR-0027)

O desempate por macros está no Motor (ADR-0027). Custo conhecido: na terça do
Cutting, a gordura abaixo de 75% do piso sobe de 38% para 50% dos casos, porque
a proteína vem primeiro. A solução é a curadoria do Banco, numa fase própria:
opções com gordura e pouco carboidrato em lanche e ceia, e opções ricas em
carboidrato e pouco proteína para o Bulk.

Pré-requisitos de fases futuras:

- **Restrições alimentares (RF23)**: o Motor filtra pela Rotina informada
  (ADR-0029, PR 3b), e o app já sabe guardar a rotina (ADR-0032). Falta o onboarding
  perguntar (fase 5).
- **Menores de 18 anos**: feito no PR 3c (ADR-0029): Cutting vira Manutenção, com
  aviso, e abaixo de 14 anos o Motor recusa. **Bulk para menores não mudou** e está
  pendente de nutricionista, assim como a regra toda.
- **Descrição e porção**: a descrição em gramas não acompanha o fator (afeta
  cerca de 92% dos casos); avaliar ingredientes estruturados (campo opcional) no
  Banco.
- **Curadoria do Banco, fase 2**: feita para Cutting e Bulk nos Moldes CEDO,
  TERCA e SEXTA (9 Opções novas, ADR-0028, adendo). Faltam o fim de semana (ver
  "Fim de semana fora da curadoria").

---

## Vegetariano abaixo da meta de proteína; piso de kcal do Motor para Cutting

Achados da auditoria da curadoria do Banco (fase 2, dez/2026), medidos na grade
fictícia de 9.600 Perfis de dia. Nenhum se resolve só com opções novas.

- **Vegetariano abaixo da meta de proteína.** Mesmo com opções vegetarianas
  novas, 40% dos casos ficam abaixo de 95% da meta de proteína (63,5% no
  Cutting); vegetariano sem ovo, 60%. Fecha só com uma fonte vegetal de proteína
  (soja, tofu), que hoje não tem marcador: `RESTRICOES_ALIMENTARES` é um enum
  gravado nas Opções do Plano e validado pelo zod, então um valor novo é mudança
  de schema. Fica para a fase 3, com um **ADR aditivo** que amplie o enum.
- **Quanto o aviso de proteína aparece** (PR 3b, 300 perfis fictícios, 5 refeições):
  em **22%** dos casos vegetarianos, e em **45%** sem whey. A melhoria é a mesma:
  soja ou tofu, com o ADR que amplie o enum.
- **Piso de kcal do Motor para Cutting.** Metas de Cutting abaixo de 1.500 kcal
  são 9,8% da grade (abaixo de 1.200, 0,7%) e causam todos os casos de Cutting
  que ficam fora de ±3% depois da curadoria: o menor alcance de um Perfil de dia
  é 0,7 × a soma das menores Opções. **Feito no PR 3c, com valor provisório**
  (ADR-0029): mínimo de 1.200 kcal (feminino) e 1.500 kcal (masculino), com aviso.
  O piso resolve pouco desses casos: ver a medição em "Pendente de nutricionista:
  piso de kcal e menores de 18 anos".

## Pendente de nutricionista: piso de kcal e menores de 18 anos

Valores e regras provisórios do PR 3c (`src/motor-geracao/limites.ts`):

- **Valor do piso** (1.200 e 1.500 kcal), a fonte e se menores usam o mesmo.
- **Piso acima do gasto estimado** em pessoas pequenas e pouco ativas: o Plano de
  Cutting sai sem déficit. Decidir se o objetivo efetivo deveria virar Manutenção.
- **Regra de menores**: Manutenção no lugar de Cutting, com a proteína por g/kg e a
  Mifflin-St Jeor de adulto.
- **Bulk para menores**: sem mudança até a revisão.
- **O que o piso não resolve** (2.400 perfis adultos fictícios, Moldes padrão): os
  Perfis de Dia de Cutting fora de ±3% vão só de 89 para 87 em 2.400; o maior desvio
  dos que subiram para o piso cai de 41% para 29%. É limite do Molde, não da meta.

**Para o onboarding da fase 5:** no Cutting com meta baixa, **sugerir 3 a 4
refeições**. Dos Perfis de Dia no piso, com 3 ou 4 refeições nenhum fica fora de
±3%; com 5, ficam 8 de 38; com 6, todos os 38.

## Pendente de nutricionista: onboarding (fase 5)

- **Sugestão do número de refeições pela meta:** 3 ou 4 abaixo de 1.400 kcal; de 1.400
  a 1.600, a mesma sugestão só para quem marcar 6; 4 ou mais acima de 3.500.
- **Nível de atividade:** a explicação de cada nível, e o fato de os dias de treino não
  entrarem no cálculo.
- **Refeição Livre:** a estimativa de 900 kcal, mantida, e a alternativa proporcional.
  Com 35% da meta, os dias livres fora de ±3% caem de 18,4% para 2,2%, mas o app passa a
  supor uma refeição de cerca de 510 kcal para metas abaixo de 1.600.
- **Menor de 18 anos que escolhe Cutting e recebe Manutenção:** se o texto basta.
- **Treinar logo ao acordar**, sem pré-treino.

**Para a revisão jurídica** (brand.md, seção 10): o texto do aviso de dados do
onboarding e o uso por menores de 18 anos.

## Fim de semana fora da curadoria do Banco

As Opções novas de Cutting e Bulk **não entram no Molde do fim de semana** (e a
Refeição Livre continua lá). Medido na grade de 9.600 casos, com as 4 Opções novas
no fim de semana, a gordura abaixo do piso passava de 30,7% para 66,8% no Bulk e
de 48% para 71,8% na Manutenção (Cutting: de 81% para 85,7%): a Refeição Livre
(40 g de gordura **estimados**) e o `jantar-ceia-padrao` carregavam a gordura do dia, e as Opções novas tiram esse
papel deles. Nenhuma variante testada cumpriu o critério de não piorar mais de
5 pontos em ±3%, proteína < 95% e gordura abaixo do piso. Efeito: o Bulk do fim de
semana segue com 26,5% fora de ±3% (metas altas, teto do Molde) e o sábado do Bulk
ainda fica 9% abaixo da meta na tela Semana.

- **Por que fica de fora:** no Bulk, a Refeição Livre no almoço cai de 74% para 32%
  dos cardápios (o Motor passa a fechar a kcal com as Opções novas) e a gordura do
  dia cai junto.
- **Cutting no fim de semana** (proteína abaixo de 95% em 29,8%, gordura abaixo de
  75% do piso em 55%): é **limite do Molde**, que tem 4 combinações e dois slots de
  Opção única; Opção nova não resolve sem mudar o Molde.
- **Quando resolver:** na fase do Motor (molde pela rotina), **junto da decisão
  "Refeição Livre não é padrão"** (decisão 3 de "Perfis de dia e rotina do
  usuário"): com ela desligada por padrão, o fim de semana deixa de depender dela
  para carregar a gordura. Alternativas: Opções de fim de semana com gordura (as de
  ovo e abacate) junto das de carboidrato, ou decidir o que a Refeição Livre
  representa no Motor (hoje ela só entra pela kcal).
- **Situação depois do PR 3d:** resolvido **só no Molde gerado pela rotina**, onde a
  Refeição Livre é desligada por padrão. Com 3 a 5 refeições, o Bulk do fim de semana
  cai para 4,2% fora de ±3%, e o Cutting, para 11,9% com proteína abaixo de 95%. **Na
  rotina padrão (sem rotina informada) o problema continua e não será corrigido**: a
  Refeição Livre segue como Opção do fim de semana, com os números acima, até o
  onboarding da fase 5 enviar sempre a rotina.

**Para o onboarding da fase 5 (Refeição Livre):** perguntar se liga, o dia e a
refeição (almoço ou jantar). No Cutting ela pesa: o dia fica fora de ±3% em 23,2% dos
casos (sempre, com meta abaixo de 1.500 kcal), e a proteína, abaixo de 95% em 58,8%.
O Motor avisa as duas coisas; avaliar avisar já na própria pergunta.

**Estimativa proporcional da Refeição Livre (avaliar na fase 5):** a estimativa fixa de
900 kcal pesa muito para metas baixas (cerca de 56% de uma meta de 1.600 kcal), e as
outras refeições não têm como compensar. Avaliar uma estimativa proporcional à meta.

## Para o nutricionista: valores das Opções que não foram verificados

Os macros do Banco são estimativas (ver "Revisão de nutricionista antes de uso por
terceiros"). Os itens abaixo são os que ficaram **sem linha de tabela** ou com
premissa, na curadoria de dez/2026 (ADR-0028, adendo):

- **3 ovos = 150 g** de parte comestível (50 g por ovo): premissa, não verificada.
- **Tapioca em goma seca:** `tapioca-banana-mel` usa "50g de goma seca" com a linha
  *Polvilho, doce* (TACO 146, alimento seco); não há linha da tapioca pronta, e a
  descrição foge da convenção do alimento pronto.
- **Azeite: 10 ml ≈ 9 g** (densidade não verificada).
- **Macarrão cozido** vem da USDA FDC 169737 (*Pasta, cooked, enriched, without added
  salt*), não da TACO, que só tem o macarrão cru (nº 40).
- **Carne bovina grelhada** usa a linha do patinho sem gordura (TACO 377). Se a
  carne comida for outra (acém, alcatra, com gordura), a proteína e a gordura mudam.
- **Hambúrguer caseiro** foi corrigido pela mesma diferença de carne (+18,85 g de
  proteína, +2,75 g de gordura nos 150 g), não recalculado ingrediente a ingrediente.
- **Refeição Livre** (900 kcal, 30/105/40) é um marcador, não uma medida.
- **Pasta de amendoim** (`banana-pasta-amendoim`) usa a linha *Amendoim, torrado,
  salgado* (TACO 558): a TACO não tem pasta de amendoim.
- **4 claras = 130 g** (`omelete-claras-queijo`): premissa, não verificada.

Marcadores de restrição **conservadores ou duvidosos** (auditoria do PR 3b, dez/2026;
a tela não pode tratar o filtro como garantia para alérgicos):

- **Ovo em massa e pão industrial** (conservador): `macarronada-carne` (há macarrão
  com ovos), `hamburguer-caseiro` (pão de hambúrguer) e `sanduiche-pasta-amendoim`
  (pão de forma) estão marcados com ovo, embora muitas marcas não tenham. O pão
  francês não está marcado.
- **Aveia marcada com glúten** (conservador): a aveia não tem trigo, mas costuma vir
  contaminada.
- **"lactose" vale para todo leite e derivado**, inclusive whey, sem separar
  intolerância à lactose de alergia à proteína do leite, e sem contar versões zero
  lactose.
- **Queijo no vegetariano:** pode levar coalho animal; o filtro "carne" não tira.
- **"oleaginosas" junta amendoim e castanhas** (conservador).
- **Traços e contaminação** (cuscuz de milho, goma de tapioca, pasta de amendoim,
  castanhas) e **soja** (pão, whey) não têm marcador.
- **Refeição Livre** não tem marcador porque o conteúdo é livre: o filtro não vale
  para ela.

---

## Cardápio gerado no onboarding no lugar dos Perfis de dia fixos

Os quatro Perfis de dia (CEDO, TERCA, SEXTA, FIM_DE_SEMANA), seus horários e a
presença de whey em quase todo lanche, pré-treino e ceia são **suposições da
rotina original** do primeiro usuário, não regras do produto. Para amigos e
outros usuários (v2, ADR-0017) isso deve ser substituído por um cardápio gerado
a partir de **restrições, preferências e rotina** coletadas no onboarding:
quantas refeições, em que horários, com ou sem suplemento, sem lactose, sem
glúten, vegetariano. O campo `restricoes` das Opções do Banco já existe como
dado para isso (RF23); falta o Motor filtrar por ele e o onboarding coletar.
Mexer na estrutura da TERCA (ex.: um quinto slot) foi recusado na curadoria
exatamente por ser rotina pessoal: fica para esse desenho.
O mesmo vale para o pré-treino "antes do JJ das 17h" do perfil SEXTA
(Molde SEXTA, em `moldes.ts`), que o ADR-0024 deixou fora da unificação do
jiu-jítsu.

---

## Perfis de dia e rotina do usuário: decisões e fases

Resultado da auditoria dos Perfis de dia (23/12/2026), com a direção aprovada
pelo dono do projeto: primeiro separar o **molde** (quantas refeições e quando)
do **Banco** (o que comer), sem mudar resultado; depois derivar o molde da
rotina informada. Ao contrário do resto deste arquivo, as oito decisões abaixo
**estão aprovadas** e registradas no ADR-0028. Só a separação está implementada
(fase 1).

Pendências encontradas na auditoria:

- **A divisão de treino não respeita os dias escolhidos.** As sessões são presas
  ao dia da semana (`SESSOES_SEMANA`) e o Motor só filtra: Segunda, Quarta e
  Sexta dá duas sessões, ambas de peito e tríceps; Sexta e Domingo não dá
  nenhuma, sem aviso. Hoje não aparece porque o onboarding não envia os dias e
  vale o cronograma padrão. Resolvida no Motor para quem envia a rotina (PR 4b).
- **Suplementos aparecem para todos.** Todas as opções de pré-treino têm whey, e
  o checklist padrão traz "Tomar creatina e vitaminas", sem perguntar se a
  pessoa usa.

Decisões aprovadas:

1. **Horários:** o app propõe, a partir de acordar, dormir e treino, e o usuário
   edita.
2. **Número de refeições:** de 3 a 6 por dia, padrão 4 ou 5, com aviso quando a
   meta não couber.
3. **Refeição Livre:** desligada por padrão; o usuário liga e escolhe o dia e a
   refeição (almoço ou jantar).
4. **Mudança nos dias de treino:** o cardápio fica congelado no Plano e o app
   oferece gerar um novo.
5. **Fator de atividade:** hoje não depende dos dias de treino. A decisão de
   passar a depender fica para a fase do Motor, com revisão de nutricionista;
   até lá o cálculo não muda.
6. **Suplementos:** só para quem disser que usa, inclusive o item do checklist.
7. **Padrão atual:** os quatro Perfis de dia continuam valendo até o onboarding
   novo existir.
8. **Divisão de treino:** ADR próprio, pronto antes de o onboarding perguntar os
   dias.

Fases, cada uma com auditoria, aprovação e PR próprios:

- **0.** Acertos nos ADRs 0021 e 0027 e este registro.
- **1.** ADR-0028 e separação de molde e Banco, com resultado idêntico. Feita: as
  escolhas de hoje estão congeladas em dois arquivos de referência
  (`perfis-padrao.golden.json` e `cardapios.golden.json`).
- **2.** Curadoria do Banco: cerca de 10 opções novas para as restrições (RF23),
  mais as pendências do ADR-0027. É a **única fase que pode refazer as
  referências congeladas**, com o diff aprovado pelo dono do projeto (exceções
  aprovadas: o marcador "ovo" no PR 3b e o piso de kcal no PR 3c). Unificar
  também as duas descrições mais curtas do fim de semana (mingau e arroz com
  frango), mantidas nos Moldes para não mudar resultado.
- **3.** Motor: molde pela rotina, filtro de restrições, falha explícita quando
  uma refeição fica sem opção e regra de menores de 18 anos.
- **4.** Divisão de treino por número de dias (ADR-0030), em cinco PRs: 4a (ADR,
  referência congelada e classificação dos exercícios), 4b (divisão por dias), 4c
  (tempo, experiência, menores e avisos), sincronização do Banco de exercícios
  (ADR-0031) e 4d (curadoria e casa com halteres). Depois, antes da 5, o ADR-0032 em
  dois PRs: A (guardar rotina, restrições e suplementos, sem interface) e B
  (oferecer Plano novo quando a rotina muda).
- **5.** Onboarding novo: perguntas, consentimento e campos opcionais. Depende
  de 3 e 4. **Precisa de um ponto de entrada para quem já usa o app**, que até lá não
  tem como informar a rotina (ADR-0032).
- **6.** Revisão de nutricionista e de profissional de educação física. As duas
  bloqueiam o uso por terceiros.
- **7.** Login e nuvem (ADR-0017). Depende de 5 e 6.

---

## Rotina informada: pendências da oferta de Plano novo (ADR-0032)

O editor, a pergunta ao salvar e o convite estão no Perfil, só para quem tem rotina
informada. Falta:

- editar os horários das refeições: a rotina os guarda e a comparação os conta, mas
  o editor não os mostra, só os preserva;
- uma saída no formulário "Novo plano": ele não tem navegação nem botão para voltar
  ao Perfil, e quem desiste depende do voltar do aparelho. Já era assim antes da
  oferta, mas agora mais gente chega lá.
- **Zero dias no Perfil (vai para o PR 4 da fase 5):** quem escolhe "Não vou treinar
  agora" grava a rotina sem os dados de treino, e o Perfil mostra os padrões do Motor
  (60 min, intermediário, academia), que a pessoa não respondeu. Deve dizer "Sem
  treino" (ADR-0033).

---

## Revisão de nutricionista antes de uso por terceiros

Os macros do Banco são estimativas (TACO 4ª ed. e rótulos típicos), as metas
seguem regras gerais (Mifflin-St Jeor, proteína por g/kg, piso de gordura de
0,8 g/kg) e nada disso foi revisado por nutricionista. Antes de o app ser usado
por qualquer pessoa além do autor (v2), um nutricionista precisa revisar: os
valores das Opções, o piso de gordura, a proteína por g/kg em pesos extremos
(ex.: 231 g/dia para 105 kg em Cutting), as restrições marcadas e qualquer uso
por menores, que não recebem plano com déficit sem essa revisão.

---

## Revisão de profissional de educação física antes de uso por terceiros

A classificação dos exercícios (local e nível), os tempos por treino, os limites
para menores e iniciantes e a própria divisão por número de dias são escolha de
produto, sem revisão profissional.

**Prioridade, a resolver antes do onboarding (fase 5):** "Panturrilha em pé (carga
máxima)" prescreve carga no nome. Com rotina informada, desde o PR 4d só o adulto do
nível avançado a recebe. O treino sem rotina, o do app hoje, ainda a usa para todos,
inclusive menores de 18 anos: trocar muda a referência congelada do treino padrão.

**Os 20 exercícios do PR 4d são provisórios** (nome, séries, repetições, nível e
local). Seis vêm primeiro: `stiff-uma-perna`, `agachamento-bulgaro`,
`subida-no-banco`, `pullover-chao`, `triceps-frances` e `cadeira-na-parede`. Os
motivos estão no ADR-0030.

**Prioridade dos grupos pequenos em 30 e 45 min.** Os exercícios do PR 4d puseram
pernas em casa com halteres, e bíceps, tríceps e abdômen, no fim da lista de cada
sessão, passaram a ficar de fora mais vezes. O efeito foi aceito; a ordem é para o
profissional rever. Semanas sem cada grupo, das 127, antes → depois:

| Local e tempo | Bíceps | Tríceps | Abdômen |
|---|---|---|---|
| Casa com halteres, 30 min | 63 a 70 → 70 | 70 a 91 → 91 | 7 a 28 → 126 |
| Casa com halteres, 45 min | 7 a 63 → 70 | 28 a 70 → 70 | 0 → 126 |
| Casa com halteres, 60 min | 0 → 28 | 0 → 28 | 0 → 0 |
| Academia, iniciante, 30 e 45 min | não mudou | não mudou | 63 → 126 |

**Nomes a rever.** Sugerem resultado ou ênfase, e ficaram como estão: "Remada curvada
(cotovelo para fora — foco V-taper)", "Crucifixo inverso (posterior 3D)", "Puxada
frontal pegada larga (foco dorsais)" e "Pull-over com haltere (alongamento dorsal)".

Os limites para menores de hoje são só dois, provisórios: sem nível avançado e sem
exercício "até a falha". Dias, tempo, séries e carga não são limitados. A lista completa está no ADR-0030 ("Depende de
profissional de educação física"), e a revisão faz parte da fase 6.

---

## Divisão de treino: o que ficou em aberto nos PRs 4b a 4d (ADR-0030)

- **Bíceps, tríceps e panturrilha sem exercício próprio em 60 min.** Com 6
  exercícios por sessão, 28 das 127 combinações de dias ficam assim, todas de
  corpo inteiro: 1 dia (7) e 2 dias separados (14) sem os três; 3 dias separados
  (7) sem bíceps e tríceps. As vagas existem, mas são as últimas da lista e ficam
  de fora em 60 min. Exercício novo não resolve; trocar a ordem tiraria o abdômen.
  É escolha para o profissional. Com 75 min, desde o PR 4d só a panturrilha de quem
  treina 1 dia fica de fora.
- **Treino de puxar em casa com halteres, 75 min.** Fica com 6 ou 7 exercícios, e não
  8, em 57 combinações: falta puxada vertical, que pede barra ou polia. Há aviso.
- **Dia sem exercícios no Perfil.** O Perfil ainda trata o dia vazio como dia de treino:
  ele aparece destacado na Rotina de treino e aceita horário, que a Semana não mostra
  (ADR-0030). A decidir se ele sai dali ou ganha um texto próprio.
- **Exercícios de perna repetidos.** Com 4 dias ou mais, o stiff com halteres do
  iniciante aparece duas vezes na semana, na academia e em casa. Em casa com
  halteres, a cadeirinha na parede e a flexão de pernas com toalha também se
  repetem, em qualquer nível, e em 75 min o agachamento com haltere do iniciante.
- **"Definir horário" na Semana do celular.** Em "Próximos dias", o nome do treino
  divide a linha com "definir horário" e quebra: um dia de pernas (4 grupos)
  ocupa 5 linhas. Ideia: passar "definir horário" para baixo do nome. É mudança
  de design, então precisa de aprovação e capturas; antes da fase 5.
- **Regra do rótulo "Corpo inteiro" (decidida).** Em Hoje, na Semana e na página
  de um dia, a sessão se chama "Corpo inteiro" só quando tem peito, costas e
  pernas (quadríceps ou isquiotibiais). As outras listam os grupos, por mais que
  sejam: o sábado do treino padrão tem cinco, sem peito, e continua listando. O
  Calendário e o Diário sempre mostram os grupos.

---

## Treino em casa sem equipamento

Para quem treina sem equipamento, o Banco só tem flexão, abdômen e, desde o PR 4d, um
exercício para cada grupo da perna: faltam cerca de 14, e costas é o ponto mais
difícil. Fica fora da fase 4, que abre só academia e casa com halteres e banco
(ADR-0030). O onboarding não oferece este local.

---

## Meta de peso e Recordes no Progresso (fora da v1)

A referência da tela Progresso (fase 5) traz duas peças que ficaram fora da v1:

- **Meta de peso** ("faltam N kg" e a linha tracejada no gráfico): o domínio
  não tem campo de peso-alvo. O `GraficoLinha` já aceita `meta` opcional; falta
  o campo no Usuário ou no Plano (com ADR, por mexer no schema) e onde o
  usuário o define (onboarding ou Perfil).
- **Recordes** (maior carga por exercício): não há campo de carga.
  `RegistroDeExercicio` guarda só opção escolhida, séries e repetições, e o app
  grava `registros_exercicio` sempre vazio (a Hoje marca só "treino feito").
  Depende de registrar carga por série no treino antes de existir o que mostrar.

---

## Splash seguir o tema salvo

Desde que o tema salvo passou a valer na abertura (script de `tema-core`
injetado no `<head>`), a Splash ficou fora de compasso com quem salvou **Claro**:
ela continua sempre escura (fundo e texto fixos em `src/styles/esculturas.css`,
por desenho) e só aparece quando a abertura do IndexedDB passa de ~150 ms
(`src/main.tsx`). Numa abertura lenta com Claro salvo, a sequência é
**claro → Splash escura → claro**, e a barra do sistema (`theme-color`) fica
**clara durante a Splash**. Antes da correção, a barra começava sempre escura e
combinava com ela.

Pendência: decidir se a Splash ganha uma versão clara (e acompanha o tema
salvo) ou se continua sempre escura e a barra do sistema é que fica escura
enquanto ela estiver na tela. A abertura nativa do PWA (`background_color` do
manifest) é escura e não depende do tema salvo.

---

## Texto da sugestão de novo Plano

Hoje o aviso usa o texto do Progresso, numa única fonte
(`textoSugestaoNovoPlano` em `progresso-peso-core.ts`), no Progresso e no
Perfil: "Seu peso está X% acima/abaixo da base do Plano atual." Avaliar a
redação do desenho do Perfil: **"Seu peso está X% abaixo do início deste plano.
Vale gerar um novo."**, nas duas telas.

---

## "0 dias seguidos" no cartão da navegação lateral

Observado na fase 6a (fora de escopo): no PC, o cartão do usuário no pé da
navegação lateral (`src/components/CartaoUsuario.tsx`) mostra "0 dias
seguidos" nas capturas do harness, inclusive na tela Perfil. A sequência é
calculada pela mesma regra do painel da Hoje (`painel-core.sequenciaDeDias`).
Pendência: verificar se o zero é o esperado para a fixture (sem dias
completos até hoje) ou um defeito da contagem, e decidir se o cartão deve
continuar mostrando a sequência quando ela é zero. O cartão também ainda usa
o ícone de perfil, não as iniciais do `AvatarPerfil`.

---

## Ícone próprio para o Diário

Fase 6b: a linha do Diário no Perfil usa o ícone `check`, porque o DS não tem
o ícone de documento/livro do desenho (Perfil-pc3). Pendência: desenhar um
ícone próprio para o Diário (documento ou livro) no `Icone`, com entrada na
galeria, e trocá-lo no Perfil.

---

## "Eras do plano" no atalho do Diário (PC)

Fase 6b: o cartão de atalhos da coluna lateral do Diário no PC diz "Eras"; o
desenho (Diario-pc3) diz **"Eras do plano"**. Trocar o texto, se quisermos.

---

## Grupos do treino no painel do Calendário

Fase 6b: no Diário, o treino mostra até dois grupos musculares e "+N" (a lista
completa vai para o leitor de tela). O painel do dia do Calendário v2 ainda
mostra todos ("Treino · Quadríceps, isquiotibiais, panturrilha, abdômen e
costas"), o que pode quebrar em duas linhas no celular. Avaliar o mesmo corte
ali.

---

## Alinhar o espaçamento das Eras com o Diário e o Calendário

A tela Eras tem 16px entre o topo (Hero) e o conteúdo; o Diário e o
Calendário, nenhum. O espaço vinha, por coincidência de nome, da regra `.eras`
da Histórico antiga; na limpeza pós-fase 6 ele foi mantido em `eras.css`
(`.eras { display: grid; gap: var(--space-4) }`) para a tela não mudar.
Pendência: decidir o espaçamento comum das três telas de segundo nível.

---

## Avaliar remoção da lógica pura que só as telas antigas usavam

Depois da limpeza pós-fase 6 (sem a Histórico e o Calendário antigos), estes
itens só são usados pelos próprios testes:

- `src/features/calendario/aderencia-core.ts`: `resumirDia`,
  `rotuloNivelAderencia`, `formatarDiasRegistrados` e os tipos
  `NivelAderencia`, `ResumoDia` e `ResumoMes`;
- `src/features/historico/historico-core.ts`: `resumirEras`,
  `resumirRegistro`, `ordenarRegistrosCronologico` e `nomesRefeicoesDoPlano`;
- `src/features/historico/historico.integration.test.ts` (caminhos de
  leitura da persistência das telas antigas).

Ficaram como estão, com os testes. Fora do escopo da UI, também só usadas por
testes: `saudacaoDoDia` (hoje-core), `formatarDesde` (perfil-core),
`estadoProgresso`, `serieParaGrafico`, `pontosSvg` e `areaSvgPath`
(progresso-peso-core).

---

## Backup: o que ficou de fora (ADR-0026)

- **Lembrete de backup**: um aviso discreto no Perfil quando o último backup
  ficou antigo (exige guardar a data da última exportação no aparelho).
- **Backup automático**: gerar o arquivo sozinho de tempos em tempos (o PWA
  não grava arquivos sem um gesto da pessoa; avaliar a File System Access API
  no PC e o que o iOS permite).
- **Mesclar** em vez de substituir: juntar um backup aos dados atuais. Precisa
  de regra clara para conflitos de Plano Ativo, de Registro por data e de peso
  por data.

---

## Dois Registros na mesma data

Duas abas abertas num dia sem Registro criam dois Registros na mesma data;
avaliar índice único por data (exige ADR e migração aditiva).

Como as telas se comportam hoje, **só por leitura do código** (23/12/2026, não
reproduzido no app). Nenhuma quebra, mas não escolhem o mesmo Registro. O
IndexedDB devolve os empates de data em ordem de `id`, que é um UUID aleatório:
"primeiro" e "último" abaixo são o menor e o maior `id`, não o mais antigo e o
mais novo.

- **Hoje** (e `/dia/:data`): abre e edita o primeiro (`buscarPorData`); o outro
  não aparece. Enquanto as duas abas seguem abertas, cada uma grava no seu; ao
  recarregar, as duas passam a mostrar o primeiro, e o que foi marcado só no
  outro parece ter sumido (continua no banco). Na semana e na sequência do
  painel, o dia de hoje usa o Registro aberto e os dias passados usam o último.
- **Diário**: a linha do dia mostra o último, mas tocar nela abre `/dia/:data`
  com o primeiro: os valores podem diferir, e editar ali não muda a linha. No
  resumo do mês, "dias registrados" conta os dois e a aderência média inclui os
  dois; os treinos contam o dia uma vez (o último).
- **Calendário**: o anel e o painel do dia usam o primeiro; as contagens do mês
  (completos, parciais, faltas) e a aderência da semana usam o último. O anel
  pode não bater com os totais.
- **Semana**: usa o primeiro (`find`) em tudo; bate com Hoje e `/dia/:data`.
- Fora dessas quatro: em Progresso, aderência, treinos e constância usam o
  último, e a média de kcal conta os dois; em Eras, a contagem de dias conta os
  dois; a sequência do cartão do Usuário (PC) usa o último até para hoje, e
  pode diferir da de Hoje.

---

## Registro cujo Plano não existe

Verificado em 23/12/2026 no código e no harness (`?referencia=quebrada`):
nenhuma tela quebra; o dia é tratado como "sem plano" e sai das médias. O
backup aceita esses Registros, com aviso (ADR-0026). Pendência de texto:
`/dia/:data` e o cartão do dia na Semana dizem que o dia é "anterior ao seu
primeiro Plano", o que não é verdade nesse caso.

---

## Intermitência de montagem do harness

Investigar a intermitência de montagem do harness no test:visual (timeout,
GPU do Chrome, carga da máquina). Quatro ocorrências na semana de 22/12/2026:
a página não chega a `data-harness-pronto` em 30 s e o mesmo spec passa
isolado.

---

## Oscilação do teste visual "diário na troca de era"

Em 29/12/2026, numa rodada completa do `test:visual`, o caso escuro no PC falhou em
`esperarEstavel`: a rolagem estava em y=3321, e o teste esperava y=3143. Passou em
5 repetições do arquivo e na rodada completa seguinte. Hipótese, não confirmada: a
altura da página muda entre medir a posição e rolar. A investigar.

---

## Oscilação das capturas "dia-sem-plano" no desktop

As capturas `semana/dia-sem-plano-light-desktop` e `dia-sem-plano-dark-desktop`
oscilam alguns pixels entre rodadas, sem mudança de código: ruído conhecido. Em
29/12/2026 foram 3 pixels, com 1 nível de cor de diferença, e o mesmo código também
deu capturas idênticas.

A captura `diario/era-1-dark-desktop` oscila igual: em 29/12/2026, 3 pixels com 1
nível de cor em uma rodada completa, e idêntica nas outras com o mesmo código.

---

## test:visual com porta configurável

Em 28/12/2026 a porta 5174, fixa em `playwright.config.ts`, estava ocupada por outro
app local. Com `reuseExistingServer: true`, o Playwright testou esse app no lugar do
Kinetic: 357 falhas de montagem do harness em 23 minutos. Em outra porta, com uma
configuração fora do repositório, a suíte passou. Pendência: porta configurável (por
variável de ambiente) e falhar cedo quando quem responde não é o Kinetic. Pode ser
também uma das causas da intermitência acima.

---

## Ruído conhecido nas capturas

Medido em 22/12/2026 rodando as mesmas capturas duas vezes na base
(`chore/limpar-ui-antiga`) e duas na `feat/backup-dados`:

- Hero de Hoje (`hoje-treino-dark-desktop-inteira`) e de Progresso
  (`progresso-unico-dark-mobile-topo`): o fundo do Hero sai um pouco diferente
  quando a captura roda sob a carga do `test:visual` completo (até 11/255 em
  Hoje e 4/255 em Progresso). Rodando só essas specs, base e branch saem iguais
  byte a byte.
- Painel da Semana (`semana-atividades-light-*-dia-futuro`/`-dia-passado`):
  alterna entre duas versões de uma rodada para outra, na base e na branch
  (17 a 42 pixels na borda do painel, até 3/255).
- Troca de navegador, medida em 23/12/2026: capturas feitas com o Google Chrome
  instalado (`channel: "chrome"`) e com o headless shell do Playwright (o padrão
  do projeto) diferem em todas as telas, em geral nas bordas e no antialiasing.
  Com o mesmo navegador, base e branch saem iguais byte a byte em 187 das 206;
  as outras são 18 do Perfil (o cartão "Seus dados") e
  `semana/dia-sem-plano-dark-desktop` (1/255). Para comparar capturas, gerar as
  duas com o mesmo navegador.

---

## Build não encerra nesta máquina

build não encerra nesta máquina (net use travado no Windows)

Resolvida: voltou a encerrar em 23/12.

---

## Remoção do legacy/

- legacy/index.html expõe nome, peso, altura e a UnB num repositório público; a
  remoção do legacy/ (depois da tag legacy-final) resolve.
- Regras .hero-photo* do legacy/style.css ficam sem uso até a remoção.

---

## Desempenho do Motor com 6 refeições

Resolvida no PR 3e: o pior caso (6 refeições, sem oleaginosas, um dia de descanso e
seis horários de treino) foi de **8,5 s para 0,59 s** no Chromium com a CPU limitada
em 6x, sem truncar Opções e com os mesmos cardápios. Números no ADR-0029.

- **Pendência: medir num celular real.** A CPU 6x do Chromium é uma aproximação. Fazer
  quando o onboarding (fase 5) permitir gerar pelo app um Plano com rotina: 6 refeições
  sem oleaginosas, com horários de treino diferentes. Critério: abaixo de 1 s.
- **Se o Banco crescer:** o custo acompanha o número de combinações. O teste do teto
  de 512.000 por Perfil de Dia avisa; aí é medir de novo e, se passar de 1 s, gerar
  num Web Worker.
