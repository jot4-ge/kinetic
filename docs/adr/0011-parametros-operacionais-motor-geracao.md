# Parâmetros operacionais do Motor de Geração: ajustes calóricos, macros e seleção de refeições

## Ajustes calóricos por objetivo

Cutting: −18% do TDEE (centro do range 15–20% recomendado para déficit moderado — preserva massa muscular em atletas de força sem estender o ciclo). Bulk: +12% (lean bulk — abaixo do teto de +15% para minimizar acúmulo de gordura). Manutenção e Recomposição: sem ajuste calórico (split de macros diferente, kcal_meta = TDEE).

## Proteína e piso de gordura

Proteína calculada por objetivo: 2,2 g/kg em Cutting e Recomposição (teto da faixa recomendada — preservação de massa em déficit ou neutro); 2,0 g/kg em Manutenção (homeostase muscular); 1,8 g/kg em Bulk (o superávit calórico já estimula síntese proteica — proteína adicional deslocaria carboidrato sem ganho fisiológico). Piso de gordura fixado em 0,8 g/kg — acima do mínimo fisiológico publicado (0,6–0,7 g/kg) para dar margem a flutuações sem comprometer funções hormonais. Carboidrato preenche as calorias restantes após proteína e gordura.

## Seleção de Opções de Refeição e fator de porção (revisado)

> Revisão: o texto anterior distribuía `kcal_meta` igualmente entre slots, escolhia a Opção mais próxima de `kcal_meta ÷ n_refeições` e afirmava que o Banco tinha opções de kcal "aproximadamente equivalentes entre slots". Os dados contradizem isso: os slots vão de ~190 a ~900 kcal, cada Perfil de Dia só alcança uma faixa fixa de kcal (CEDO 2.087–2.504, TERCA 1.489–1.581, SEXTA 1.840–1.932, FIM_DE_SEMANA 1.900–2.302) e, numa grade de 9.600 Planos fictícios, a meta caía dentro da faixa do perfil em só 13% dos casos; 76% das somas ficavam abaixo da meta (Bulk de ~76 kg seguia o cardápio à risca e comia ~850 kcal a menos). Causa: teto discreto do Banco e nada escalava porção. Arredondamento não contribui (≤0,5 kcal).

Por Perfil de Dia, o Motor agora faz duas coisas, de forma determinística:

1. **Escolhe a combinação** de Opções (uma por slot) e **calcula um fator de porção** que minimizam `|soma_escalada − kcal_meta|`. *(Revisto pelo [ADR-0027](0027-motor-desempata-por-macros.md): as combinações a até 1% da meta concorrem entre si pelos macros.)*
2. **Escala** kcal e macros das Opções escaláveis pelo fator. A `descricao` (texto livre) não é reescrita.

Parâmetros (constantes nomeadas em `src/motor-geracao/escala-porcao.ts`):

- **Um fator por Perfil de Dia**, não por refeição: uma única incógnita por perfil, sem pesos por slot (rejeitados acima) e preservando as proporções do cardápio curado.
- **Passo 0,05** (legível: "porção ×1,25") e **limite [0,7; 1,5]**. Fora disso o desvio é **declarado**, não se inventa porção absurda.
- **Opções não escaláveis** (`escalavel: false`, hoje só a Refeição Livre, cuja descrição promete "abaixo de 1000 kcal") entram na soma com fator 1. O fator é calculado sobre a parte escalável: `f = (kcal_meta − kcal das não escaláveis) ÷ kcal das escaláveis`, arredondado ao passo e limitado.
- **Escalado e arredondado por Opção**: `Math.round(valor × f)` em kcal, proteína, carboidrato e gordura.
- **Desempate fixo**: menor desvio, depois menor `|f − 1|`, depois a primeira combinação na ordem de declaração do Banco. *(Vale para a escolha só por kcal, que virou referência; o desempate completo está no ADR-0027.)*
- **Tolerância declarada: ±3% da `meta_calorica_diaria`** (`TOLERANCIA_META`). Com o passo de 0,05 e folga de escala, o desvio simulado ficou ≤2,6%. Fora da tolerância, o desvio é residual: acontece quando o fator bate o limite (na grade simulada, ~33% dos casos, quase todos metas altas em perfis de 4 slots).

Cada Opção escolhida carrega `porcao` (o fator; 1 para as não escaláveis) no Plano, com `macros` **já escalados**. O Plano continua auto-contido (ADR-0003, ADR-0012) e os consumidores continuam lendo `opcao.macros`. Plano sem `porcao` (gerado antes desta revisão) vale fator 1.

O desvio residual não é campo do Plano: deriva-se de `soma das kcal do Perfil − meta_calorica_diaria`, e "bateu o limite" deriva-se de `porcao` em 0,7 ou 1,5. A UI avisa, de forma discreta, quando o desvio passa de `TOLERANCIA_META`, em Planos novos e antigos.

Mantido: Tiebreak por posição de declaração no Banco, sem estado adicional. O fator reduz a soma kcal ao alvo, mas **não corrige a composição**: o Banco é rico em proteína e pobre em gordura, e escalar para cima aumenta o excesso de proteína. Isso é curadoria do Banco (issue `revisao-macros-banco`), fora do escopo desta decisão. O ADR-0027 melhora a composição pela escolha da combinação, dentro da faixa de kcal; o restante continua sendo curadoria.

## Distribuição calórica por Perfil de Dia (ADR-0012)

Cada Perfil de Dia é resolvido sobre a mesma `kcal_meta` (o fator é por perfil, calculado sobre os slots daquele perfil). Perfis com menos slots esbarram antes no limite de escala; perfis com mais slots fecham a meta com folga.

`meta_calorica_diaria` continua sendo a meta de referência para calcular macros-alvo e monitorar aderência. Com o fator, a soma de cada perfil fecha a meta dentro de ±3% quando há folga de escala, em vez de variar por perfil "por design" como dizia a versão anterior. A afirmação anterior de que a variação entre perfis espelhava o gasto real da semana **foi retirada**: os dados mostram que ela era efeito do teto discreto do Banco, não de uma modulação intencional, e que não dependia da meta.

Rejeitado: pesos por slot (25% no café, 30% no almoço...), porque os pesos não estão definidos no produto; fator por refeição, porque é indeterminado (infinitas soluções) e exigiria esses pesos; ampliar o Banco para cobrir toda a faixa de metas, por ser curadoria manual de custo alto e que não substitui o fator.

Consequências:
- Planos existentes não mudam (ADR-0003). Um Plano novo (Perfil → "Gerar novo plano") nasce com `porcao`. Planos antigos seguem com as somas antigas e recebem o mesmo aviso de desvio, sem citar limite de porção.
- Metas altas em perfis curtos (ex.: Bulk em TERCA) ainda ficam abaixo da meta, e isso é declarado ao usuário em vez de escondido.
