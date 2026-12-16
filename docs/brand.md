# Kinetic — Brand Book

> Versão 2 (aceita; implementação em fases, ver [ADR-0022](adr/0022-camada-ui-e-remodelagem-em-fases.md)), que revisa parcialmente o [ADR-0013](adr/0013-identidade-visual-kinetic.md) (paleta) e o [ADR-0016](adr/0016-ornamentacao-expressiva-voz-contida.md) (ornamentação concentrada; "dados sempre limpos" continua valendo), conforme o [ADR-0020](adr/0020-identidade-visual-v2-ouro-e-azul-egeu.md) (aceita).
>
> Documento de referência visual do projeto. Toda decisão de UI (cor, tipografia, espaçamento, imagem, componente) deriva daqui. Se algo não está definido aqui, é decisão pendente: pergunte antes de assumir. O Design System publicado traz os mesmos tokens e os componentes com pré-visualização.

---

## 1. Identidade

**Nome:** Kinetic, do grego *kinesis*, movimento.
**Tagline:** "move with purpose", sempre em minúsculas, acompanhando o wordmark.

**Conceito central:** a dualidade grega entre **ordem e movimento**. A rotina como estrutura que liberta, não que aprisiona. O mundo é greco-heroico: pedra, bronze, ouro e o azul do Egeu.

**Metáfora de produto:** uma agenda moderna, estruturada e legível. Séria porque funciona, não porque é solene.

---

## 2. Persona

Pessoa disciplinada, com pouco tempo, que leva treino e alimentação a sério e precisa de clareza, não de motivação. Encontra no app um facilitador de organização, não um coach.

**Implicação direta no design:** zero conteúdo motivacional genérico, zero gamificação exagerada, zero exclamações. O usuário já está motivado; o app entrega estrutura.

---

## 3. Voz contida, visual expressivo

São dois eixos independentes: o Kinetic **fala pouco** e **mostra muito**.

### 3.1 Tom de voz (contido)

- Rótulos curtos, no imperativo: "Registrar refeição", nunca "Que tal registrar sua refeição?".
- Mostre o dado, não a frase: "382 kcal", nunca "Você consumiu 382 kcal hoje!".
- Sem exclamação em copy de sistema, sem "por favor" em instrução, sem texto motivacional.
- Português do Brasil. A única copy em inglês é a frase de constância do cartão de compartilhar: "Consistency is strength", por decisão de produto.

### 3.2 Expressão visual

A identidade greco-heroica é afirmada no **ambiente**: o Hero com mármore e luz, o Frontão nos títulos, a Medalha nas conquistas. A linha inegociável continua:

> **Ornamento no ambiente é livre. Ornamento sobre os dados é proibido.**

Dado é tudo que se lê rápido: macros, kcal, pesos, listas de refeições e exercícios, rótulos de campo, estados de registro. Sobre dado não há textura, imagem de fundo, faixa dourada nem serifa decorativa. Cartões são limpos: fundo liso e hairline.

---

## 4. Cor

Dois temas com o mesmo peso: **Pedra** (claro) e **Negro** (escuro). Toda tela nasce e é revisada nos dois.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `bg` | `#F1F3F3` | `#07090C` | Fundo de página. O escuro é negro profundo, nunca cinza genérico |
| `bg-elevated` | `#E4E8E9` | `#10151B` | Cartões e superfícies elevadas |
| `text` | `#1D2329` | `#E9EDF1` | Texto principal e dados |
| `text-muted` | `#505A63` | `#9AA3AD` | Texto secundário |
| `accent` | `#C9A84C` | `#C9A84C` | Ouro: preenchimento e marca. Idêntico nos dois temas |
| `accent-text` | `#6E5509` | `#C9A84C` | Ouro para texto e anel de foco |
| `on-accent` | `#14110A` | `#14110A` | Texto sobre `accent`. Nunca branco |
| `secondary` | `#285583` | `#7FA8D8` | Azul egeu, segundo acento |
| `pilar-refeicoes` | `#C9A84C` | `#C9A84C` | Pilar Refeições (= `accent`) |
| `pilar-treino` | `#285583` | `#7FA8D8` | Pilar Treino (= `secondary`) |
| `pilar-agua` | `#5E9BD4` | `#B9D6F0` | Pilar Água: só preenchimento e traço |
| `border-hairline` | `rgba(29,35,41,.16)` | `rgba(233,237,241,.13)` | Bordas finas e trilhas |
| `ouro-moldura` | `rgba(110,85,9,.34)` | `rgba(201,168,76,.30)` | Cartão em destaque e filete de título |
| `ouro-tint` | `rgba(201,168,76,.20)` | `rgba(201,168,76,.14)` | Fundo suave de etiqueta e item ativo |
| `feedback-erro` | `#93413D` | `#D68B85` | Erro de validação, sempre com texto |

Também existem `ouro-grad-1` (`#8F7326`) e `ouro-grad-2` (`#E3BF5E`) para arcos e barras de destaque, `sombra-cartao` e os tokens `hero-*`, que valem só sobre o Hero.

### 4.1 Regras de cor

- **Dois acentos, nenhuma terceira cor.** O ouro é o principal, o azul egeu é o segundo. Não crie outras cores de destaque; a expressividade vem de forma e ornamento.
- **Ouro é preenchimento.** Ouro em texto é `accent-text`. No tema claro, `accent` sobre `bg-elevated` dá só 1,85:1: nunca como texto nem foco.
- **Cada pilar tem cor fixa em toda tela**, sempre com rótulo ou ícone: a cor sozinha não carrega o sentido. Nunca troque a cor de um pilar entre telas. `pilar-agua` precisa ficar distinto de `pilar-treino` nos dois temas.
- **Sucesso e aviso ainda não existem.** Erro usa `feedback-erro` e sempre vem com texto.
- O Negro não é a inversão do Pedra: é o negro profundo com elementos emergindo da escuridão.

---

## 5. Tipografia

| Papel | Fonte | Tokens | Regra |
|---|---|---|---|
| Marca e títulos | **Cinzel** | `wordmark` 17px (0,16em), `titulo-hero` 38, `titulo-tela` 28, `titulo-secao` 16 | Só wordmark, Hero e títulos. Nunca em corpo, rótulo de campo, botão ou dado |
| Corpo e UI | **Inter** | `corpo` 15, `corpo-ui` 14, `meta` 12 | Peso 400, com 500 para ênfase. Nunca 700 |
| Dados | **Mono** com `tabular-nums` | `dado` 13, `dado-destaque` 26, `etiqueta` 11 | Números, kcal, macros, pesos e etiquetas |

Piso: 12px para metadado e 14px para corpo. A etiqueta de 11px em caixa alta é a única exceção, e só com texto curto. JetBrains Mono não está hospedada: cai para a mono do sistema.

---

## 6. Logo e símbolo

**Símbolo A3 Clássico:** três colunas, a central mais alta, sobre estilóbata. A diferença de altura é o movimento. O componente `Simbolo` o desenha em SVG; os arquivos do ícone do app ficam no repositório.

**Logo completa:** símbolo, wordmark KINETIC em Cinzel (0,16em) e a tagline "move with purpose" em minúsculas. Usos: splash, cabeçalho, onboarding e, no PC, a barra lateral.

**Símbolo solo:** ícone de app, favicon, avatar e contextos abaixo de 48px.

---

## 7. Imagem e ornamento

### 7.1 Onde o ornamento vive

| Elemento | O que é | Onde |
|---|---|---|
| **Hero** | Mármore e luz, acompanha o tema (claro no claro, negro no escuro). Compacto ao rolar (324px, 128px compacto) | Topo das telas |
| **Frontão** | Título com linhas laterais, Cinzel | Títulos de tela e de seção |
| **Medalha** | Remate de conquista | Recordes e marcos |
| **Colunas** | Faixas verticais de ambiente, opacidade muito baixa | Só dentro do Hero |

A Moldura de borda dupla e o Meandro da v1 foram retirados. A única sombra do sistema é a do cartão `sobreposto` sobre o Hero. Ornamento é SVG ou CSS, estático; a única animação é o recolher do Hero. Nunca atrás de dados densos.

### 7.2 Figura do corpo (onboarding)

O mapa de áreas de foco usa uma figura vetorial de mármore em pé, simétrica e com proporções clássicas, dentro de um nicho em arco escuro. As áreas selecionadas acendem em ouro sobre o mármore. A figura é desenhada para o app: não usa fotografia de escultura, para não depender de crédito nem de ângulo fixo. Toda seleção tem alternativa em lista de opções, e áreas de frente e de costas aparecem em abas.

---

## 8. Componentes

`Simbolo`, `Hero`, `Cartao`, `Frontao`, `Etiqueta`, `Botao`, `Seguiu`, `Campo`, `Numero`, `Navegacao`, `Icone`, `Metrica`, `BarraProgresso`, `Anel`, `Arco`, `Colunas`, `Copos`, `Marcadores`, `Medalha`, além de `Painel` e `Escolha` (fase da Semana). Eles substituem `Moldura`, `Meandro` e `IndicadorAderencia` e formam a camada `src/ui/` ([ADR-0022](adr/0022-camada-ui-e-remodelagem-em-fases.md)).

- **Cartão:** fundo liso `bg-elevated`, hairline, `radius-lg` (20px), padding `space-4`. Sem textura, sem moldura.
- **Métrica:** número grande em mono, rótulo pequeno em `text-muted`. Nada de ornamento dentro da caixa.
- **Progresso:** barras e arcos finos, preenchimento na cor do pilar ou em gradiente de ouro, trilha em hairline. Percentual e valores absolutos sempre visíveis.
- **Botão primário:** fundo `accent`, texto `on-accent`. Um único CTA primário por tela. **Secundário:** hairline com texto `text`.
- **Escala:** passos de 4px (`space-1` a `space-8`, até 64px); margem lateral de celular `space-5`. Raios: `radius-sm` 10, `radius-md` 14 (botões e campos), `radius-lg` 20 (cartões), `radius-xl` 28 (Hero), `radius-pill`.
- **Movimento:** 150 a 250ms com `ease`, sem bounce, zerado em `prefers-reduced-motion`.
- **Layout:** celular em uma coluna, Hero no topo e `Navegacao` em barra inferior com safe area. PC com `Navegacao` lateral e conteúdo em duas ou três colunas. Destinos: Hoje, Semana, Progresso e Perfil; o Diário é segundo nível do Perfil.

### 8.1 Fazer e não fazer

| Fazer | Não fazer |
|---|---|
| Ouro pleno em métricas e ação; ouro de ambiente no Hero | Ouro em texto no tema claro com `accent` |
| Cor de pilar com rótulo ou ícone | Cor sozinha carregando o sentido |
| Cartões lisos, com hairline | Textura, moldura ou sombra em cartão |
| Cinzel em títulos | Cinzel em corpo, rótulo, botão ou dado |
| Números como protagonistas | Ornamento ou texto motivacional competindo com dados |
| Revisar a tela nos dois temas | Aprovar só o escuro |

---

## 9. Acessibilidade

- Texto passa AA nos dois temas. `text` sobre `bg`: 14,2:1 (claro) e 16,9:1 (escuro). `text-muted`: 6,3:1 e 7,8:1. `accent-text`: 6,4:1 e 8,7:1. `secondary`: 6,9:1 e 8,1:1. `on-accent` sobre `accent`: 8,3:1.
- `accent` e `pilar-agua` no claro (1,85:1 e 2,4:1 sobre `bg-elevated`) são só preenchimento e traço.
- Anel de foco sólido de 2px em `accent-text`.
- Alvo de toque mínimo de 44px.
- `prefers-reduced-motion` respeitado. Claro e escuro seguem `prefers-color-scheme`, com toggle manual.
- Seleções visuais, como o mapa do corpo, sempre têm alternativa em lista.

---

## 10. O que este documento não define

- Os arquivos finais do ícone do app e a imagem do Hero (por enquanto, os do repositório).
- Cores de sucesso e de aviso.
- Ilustrações próprias além da figura do corpo.
- Som e haptics.
- Textos legais de consentimento, termos e privacidade: exigem revisão jurídica.

Qualquer decisão visual não coberta aqui vai ao dono do projeto antes de ser implementada.
