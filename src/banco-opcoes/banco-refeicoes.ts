// Banco de Opções — Refeições: o que comer (ADR-0028)
//
// Cada Opção aparece uma vez só, sem dia e sem horário. Quantas refeições, quando
// e com que nome é assunto dos Moldes (moldes.ts).
//
// Fonte: legacy/index.html (painéis cedo, tarde e sabado).
//
// ⚠ MACROS SÃO ESTIMATIVAS: o legado só tinha um total de kcal por cartão. Os
// macros foram calculados pelos ingredientes, com a TACO 4ª edição / IBGE e
// rótulos típicos. Revisar antes de uso num plano real.
//
// Convenção dos gramas: os gramas das descrições são do alimento PRONTO, como é
// comido (arroz cozido, carne grelhada), nunca cru; os macros seguem a mesma base
// (docs/adr/0028-moldes-separados-do-banco.md, adendo). As Opções de Cutting e
// Bulk têm a linha da tabela por ingrediente no mesmo adendo.
//
// Decisões:
//   - "Hidratação inicial" (0 kcal) fica de fora: a água está em
//     RegistroDeAderencia.agua_consumida_ml.
//   - O "monte seu prato" do almoço e do jantar virou um conjunto pequeno de
//     refeições completas, para não explodir as combinações.
//   - kcal = 4P + 4C + 9G em toda Opção, a mesma conta da meta (calcularMacros).
//   - `restricoes` lista o que a Opção CONTÉM (ver RestricaoAlimentar).
//     resolverMoldes tira as Opções que a pessoa evita (ADR-0029): ingrediente
//     sem marcador é bug. Na dúvida, marca (macarrão e pães industriais: ovo).
//   - Os ids são estáveis: os Registros de Aderência apontam para eles.

import type { OpcaoDeRefeicao } from "@/types"

export type TipoDeRefeicao = "cafe" | "lanche" | "principal" | "pre-treino" | "ceia"

export interface EntradaDoBanco {
  // Tipos de Refeição a que a Opção serve. Vazio = só entra quando um Molde a
  // cita pelo id.
  readonly tipos: readonly TipoDeRefeicao[]
  // true = só concorre quando a Rotina informada traz alguma restrição (ADR-0029).
  readonly so_com_restricao?: true
  readonly opcao: OpcaoDeRefeicao
}

export const BANCO_REFEICOES: readonly EntradaDoBanco[] = [
  // ─── Café da manhã ───────────────────────────────────────────
  {
    tipos: ["cafe"],
    opcao: {
      id: "shake-proteico",
      descricao: "Shake (150g banana · 200ml leite desnatado · 30g whey · 20g aveia)",
      macros: { kcal: 416, proteina_g: 34, carboidrato_g: 61, gordura_g: 4 },
      restricoes: ["lactose", "gluten", "suplemento"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "pao-com-ovos",
      descricao: "Pão francês (50g) · 3 ovos mexidos · 1 fruta",
      macros: { kcal: 444, proteina_g: 24, carboidrato_g: 51, gordura_g: 16 },
      restricoes: ["gluten", "ovo"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "mingau-aveia-whey-fruta",
      descricao: "Mingau: 55g aveia em flocos · 30g whey · 1 fruta fatiada · canela + adoçante",
      macros: { kcal: 426, proteina_g: 31, carboidrato_g: 62, gordura_g: 6 },
      restricoes: ["gluten", "lactose", "suplemento"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "bolo-microondas",
      descricao: "Bolo de microondas: 80g banana amassada · 1 ovo · 40g aveia · 30g whey (cobertura)",
      macros: { kcal: 422, proteina_g: 35, carboidrato_g: 48, gordura_g: 10 },
      restricoes: ["gluten", "ovo", "lactose", "suplemento"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "pao-queijo-frango-fruta",
      descricao: "Pão francês · 20g queijo · 100g frango desfiado · 1 fruta",
      macros: { kcal: 458, proteina_g: 42, carboidrato_g: 50, gordura_g: 10 },
      restricoes: ["gluten", "lactose", "carne"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "pao-ovos-cafe-com-leite",
      descricao: "2 pães franceses (100g) · 3 ovos mexidos · 30g queijo minas · café com 200ml leite integral",
      macros: { kcal: 706, proteina_g: 39, carboidrato_g: 70, gordura_g: 30 },
      restricoes: ["gluten", "ovo", "lactose"],
    },
  },
  {
    tipos: ["cafe"],
    opcao: {
      id: "cuscuz-banana-mel",
      descricao: "Cuscuz de milho (200g) · 1 banana grande (150g) · 1 colher de sopa de mel (20g)",
      macros: { kcal: 466, proteina_g: 6, carboidrato_g: 106, gordura_g: 2 },
      restricoes: [],
    },
  },
  // ─── Lanche ───────────────────────────────────────────
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "iogurte-whey-fruta",
      descricao: "200g iogurte zero gordura · 30g whey · 1 fruta",
      macros: { kcal: 302, proteina_g: 35, carboidrato_g: 36, gordura_g: 2 },
      restricoes: ["lactose", "suplemento"],
    },
  },
  {
    tipos: ["lanche"],
    opcao: {
      id: "pao-queijo-frango",
      descricao: "Pão francês (50g) · 20g queijo · 100g frango desfiado",
      macros: { kcal: 362, proteina_g: 41, carboidrato_g: 27, gordura_g: 10 },
      restricoes: ["gluten", "lactose", "carne"],
    },
  },
  {
    tipos: ["lanche"],
    opcao: {
      id: "overnight-oats",
      descricao: "Overnight oats (40g aveia · 30g whey · 150ml leite desnatado · 1 fruta)",
      macros: { kcal: 421, proteina_g: 34, carboidrato_g: 60, gordura_g: 5 },
      restricoes: ["gluten", "lactose", "suplemento"],
    },
  },
  {
    tipos: ["lanche"],
    opcao: {
      id: "sanduiche-pasta-amendoim",
      descricao: "Pão de forma integral (2 fatias, 50g) · 20g pasta de amendoim · 1 banana · 200ml leite integral",
      macros: { kcal: 495, proteina_g: 17, carboidrato_g: 64, gordura_g: 19 },
      restricoes: ["gluten", "oleaginosas", "lactose", "ovo"],
    },
  },
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "omelete-queijo",
      descricao: "Omelete: 3 ovos (150g) · 30g queijo minas frescal · tomate (100g)",
      macros: { kcal: 313, proteina_g: 26, carboidrato_g: 5, gordura_g: 21 },
      restricoes: ["ovo", "lactose"],
    },
  },
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "omelete-simples",
      descricao: "Omelete: 3 ovos (150g) · tomate (100g) · 1 colher de sopa de azeite (10ml)",
      macros: { kcal: 307, proteina_g: 21, carboidrato_g: 4, gordura_g: 23 },
      restricoes: ["ovo"],
    },
  },
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "ovos-cozidos-abacate",
      descricao: "3 ovos cozidos (150g) · abacate (100g)",
      macros: { kcal: 319, proteina_g: 21, carboidrato_g: 7, gordura_g: 23 },
      restricoes: ["ovo"],
    },
  },
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "frango-abacate",
      descricao: "Frango grelhado desfiado (120g) · abacate (100g) · tomate (100g)",
      macros: { kcal: 308, proteina_g: 41, carboidrato_g: 9, gordura_g: 12 },
      restricoes: ["carne"],
    },
  },
  {
    tipos: ["lanche", "ceia"],
    opcao: {
      id: "iogurte-castanha-banana",
      descricao: "200g iogurte natural integral · 20g castanha-do-pará · 1 banana (100g)",
      macros: { kcal: 351, proteina_g: 12, carboidrato_g: 33, gordura_g: 19 },
      restricoes: ["lactose", "oleaginosas"],
    },
  },
  {
    tipos: ["pre-treino", "lanche"],
    opcao: {
      id: "tapioca-banana-mel",
      descricao: "Tapioca (50g de goma seca) · 1 banana (100g) · 1 colher de sopa de mel (20g)",
      macros: { kcal: 352, proteina_g: 2, carboidrato_g: 86, gordura_g: 0 },
      restricoes: [],
    },
  },
  // ─── Principal (almoço e jantar) ───────────────────────────────────────────
  {
    tipos: ["principal"],
    opcao: {
      id: "arroz-feijao-frango",
      descricao: "Arroz branco (150g) · Feijão (100g) · Frango grelhado (150g) · Salada à vontade",
      macros: { kcal: 520, proteina_g: 55, carboidrato_g: 57, gordura_g: 8 },
      restricoes: ["carne"],
    },
  },
  {
    tipos: ["principal"],
    opcao: {
      id: "arroz-feijao-carne",
      descricao: "Arroz branco (150g) · Feijão (100g) · Carne bovina grelhada (150g) · Salada com 1 colher de sopa de azeite (10ml)",
      macros: { kcal: 669, proteina_g: 63, carboidrato_g: 57, gordura_g: 21 },
      restricoes: ["carne"],
    },
  },
  {
    tipos: ["principal"],
    opcao: {
      id: "hamburguer-caseiro",
      descricao: "Pão hambúrguer (50g) · Patinho grelhado (150g) · 20g queijo · Alface/tomate · 1 fruta",
      macros: { kcal: 618, proteina_g: 64, carboidrato_g: 50, gordura_g: 18 },
      restricoes: ["gluten", "lactose", "carne", "ovo"],
    },
  },
  {
    tipos: ["principal"],
    opcao: {
      id: "prato-reforcado-carne",
      descricao: "Arroz branco (200g) · Feijão (150g) · Carne bovina grelhada (150g) · Salada com 1 colher de sopa de azeite (10ml)",
      macros: { kcal: 769, proteina_g: 67, carboidrato_g: 78, gordura_g: 21 },
      restricoes: ["carne"],
    },
  },
  {
    tipos: ["principal"],
    opcao: {
      id: "macarronada-carne",
      descricao: "Macarrão cozido (250g) · carne bovina grelhada (100g) · molho de tomate (80g) · 1 colher de chá de azeite (5ml)",
      macros: { kcal: 675, proteina_g: 52, carboidrato_g: 83, gordura_g: 15 },
      restricoes: ["gluten", "carne", "ovo"],
    },
  },
  {
    tipos: ["principal"],
    opcao: {
      id: "prato-gigante-carne",
      descricao: "Arroz branco (300g) · Feijão (150g) · Carne bovina grelhada (100g) · Salada com 1 colher de sopa de azeite (10ml)",
      macros: { kcal: 786, proteina_g: 51, carboidrato_g: 105, gordura_g: 18 },
      restricoes: ["carne"],
    },
  },
  // ─── Pré-treino ───────────────────────────────────────────
  {
    tipos: ["pre-treino"],
    opcao: {
      id: "aveia-whey-fruta",
      descricao: "40g aveia · 30g whey · 1 fruta",
      macros: { kcal: 369, proteina_g: 29, carboidrato_g: 52, gordura_g: 5 },
      restricoes: ["gluten", "lactose", "suplemento"],
    },
  },
  {
    tipos: ["pre-treino"],
    opcao: {
      id: "pao-whey-agua",
      descricao: "Pão francês (50g) · 30g whey com água",
      macros: { kcal: 251, proteina_g: 27, carboidrato_g: 29, gordura_g: 3 },
      restricoes: ["gluten", "lactose", "suplemento"],
    },
  },
  {
    tipos: ["pre-treino"],
    opcao: {
      id: "aveia-whey",
      descricao: "40g aveia · 30g whey (sem fruta)",
      macros: { kcal: 273, proteina_g: 28, carboidrato_g: 29, gordura_g: 5 },
      restricoes: ["gluten", "lactose", "suplemento"],
    },
  },
  // ─── Ceia ───────────────────────────────────────────
  {
    tipos: ["ceia"],
    opcao: {
      id: "iogurte-whey-leve",
      descricao: "200g iogurte desnatado · 30g whey (mais leve)",
      macros: { kcal: 198, proteina_g: 30, carboidrato_g: 15, gordura_g: 2 },
      restricoes: ["lactose", "suplemento"],
    },
  },
  {
    tipos: ["ceia"],
    opcao: {
      id: "iogurte-whey-frutas",
      descricao: "200g iogurte zero gordura · 30g whey · 1~2 frutas",
      macros: { kcal: 354, proteina_g: 36, carboidrato_g: 48, gordura_g: 2 },
      restricoes: ["lactose", "suplemento"],
    },
  },
  {
    tipos: ["ceia"],
    opcao: {
      id: "vitamina-banana-amendoim",
      descricao: "Vitamina: 250ml leite integral · 1 banana · 20g aveia · 15g pasta de amendoim",
      macros: { kcal: 442, proteina_g: 16, carboidrato_g: 54, gordura_g: 18 },
      restricoes: ["lactose", "gluten", "oleaginosas"],
    },
  },
  // ─── Só com restrição ativa (ADR-0029) ──────────────────────────────────────
  // Fora da rotina sem restrições, para não mudar cardápio nenhum.
  {
    tipos: ["lanche", "pre-treino", "ceia"],
    so_com_restricao: true,
    opcao: {
      id: "banana-pasta-amendoim",
      descricao: "2 bananas (200g) · 20g pasta de amendoim",
      macros: { kcal: 351, proteina_g: 7, carboidrato_g: 56, gordura_g: 11 },
      restricoes: ["oleaginosas"],
    },
  },
  {
    tipos: ["cafe", "pre-treino"],
    so_com_restricao: true,
    opcao: {
      id: "cuscuz-ovos",
      descricao: "Cuscuz de milho (200g) · 2 ovos mexidos (100g)",
      macros: { kcal: 375, proteina_g: 18, carboidrato_g: 51, gordura_g: 11 },
      restricoes: ["ovo"],
    },
  },
  {
    tipos: ["cafe", "lanche", "pre-treino"],
    so_com_restricao: true,
    opcao: {
      id: "tapioca-frango",
      descricao: "Tapioca (50g de goma seca) · Frango grelhado desfiado (80g) · tomate (50g) · 1 colher de chá de azeite (5ml)",
      macros: { kcal: 347, proteina_g: 26, carboidrato_g: 45, gordura_g: 7 },
      restricoes: ["carne"],
    },
  },
  {
    tipos: ["principal"],
    so_com_restricao: true,
    opcao: {
      id: "arroz-feijao-queijo",
      descricao: "Arroz branco (150g) · Feijão (150g) · Queijo minas frescal (100g) · Salada à vontade",
      macros: { kcal: 565, proteina_g: 28, carboidrato_g: 66, gordura_g: 21 },
      restricoes: ["lactose"],
    },
  },
  {
    tipos: ["cafe", "lanche", "ceia"],
    so_com_restricao: true,
    opcao: {
      id: "omelete-claras-queijo",
      descricao: "Omelete: 2 ovos (100g) + 4 claras (130g) · 30g queijo minas frescal · tomate (100g)",
      macros: { kcal: 312, proteina_g: 37, carboidrato_g: 5, gordura_g: 16 },
      restricoes: ["ovo", "lactose"],
    },
  },
  {
    tipos: ["principal"],
    so_com_restricao: true,
    opcao: {
      id: "arroz-feijao-lentilha",
      descricao: "Arroz branco (150g) · Feijão (100g) · Lentilha cozida (200g) · Salada com 1 colher de sopa de azeite (10ml)",
      macros: { kcal: 535, proteina_g: 21, carboidrato_g: 88, gordura_g: 11 },
      restricoes: [],
    },
  },
  // ─── Só por citação (tipos vazio) ───────────────────────────────────────────
  // ⚠ Refeição Livre: os macros são só um marcador. O valor real do dia entra em
  // macros_reais, no RegistroDeAderencia.
  {
    tipos: [],
    opcao: {
      id: "refeicao-livre",
      descricao: "Refeição livre (o que quiser — abaixo de 1000 kcal)",
      macros: { kcal: 900, proteina_g: 30, carboidrato_g: 105, gordura_g: 40 },
      restricoes: [],
      escalavel: false,
    },
  },
  {
    tipos: [],
    opcao: {
      id: "jantar-ceia-padrao",
      descricao: "Arroz branco (150g) · Frango grelhado (150g) · Salada com 1 colher de chá de azeite (5ml) · 200g iogurte zero gordura · 30g whey · 1 fruta",
      macros: { kcal: 718, proteina_g: 85, carboidrato_g: 72, gordura_g: 10 },
      restricoes: ["carne", "lactose", "suplemento"],
    },
  },
]
