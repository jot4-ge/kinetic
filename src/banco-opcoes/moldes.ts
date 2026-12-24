// Moldes de refeição: quantas refeições, quando e com que nome (ADR-0028)
//
// O que comer está em banco-refeicoes.ts. resolverMoldes junta os dois nos Perfis
// de Dia que o Motor usa. O Molde não é gravado no Plano.
//
// Os quatro Moldes padrão são a rotina original do primeiro usuário (aulas à
// tarde, jiu-jítsu às 17h, Refeição Livre no fim de semana), não regra do
// produto. Valem até o onboarding novo. Os textos próprios dessa rotina ficam
// aqui, como descrição trocada no slot.

import type { DiaDaSemana } from "@/types"
import type { TipoDeRefeicao } from "./banco-refeicoes"

// Id de uma Opção do Banco, ou id com a descrição trocada só neste slot.
export type OpcaoDoSlot = string | { readonly id: string; readonly descricao: string }

export interface SlotDoMolde {
  readonly id: string       // vira Refeicao.id: estável, os Registros apontam para ele
  readonly tipo: TipoDeRefeicao
  readonly nome: string
  readonly horario: string  // "HH:MM"
  // A ordem importa: é o último desempate do Motor (ADR-0027).
  readonly opcoes: readonly OpcaoDoSlot[]
}

export interface Molde {
  readonly id: string
  readonly dias: readonly DiaDaSemana[]
  readonly slots: readonly SlotDoMolde[]
}

// ─── CEDO — Seg / Qua / Qui ──────────────────────────────────────────────────

const MOLDE_CEDO: Molde = {
  id: "CEDO",
  dias: ["Segunda", "Quarta", "Quinta"],
  slots: [
    {
      id: "cafe-da-manha", tipo: "cafe", nome: "Café da manhã", horario: "07:00",
      opcoes: [
        "shake-proteico",
        "pao-com-ovos",
        "cuscuz-banana-mel",
      ],
    },
    {
      id: "lanche", tipo: "lanche", nome: "Lanche", horario: "11:30",
      opcoes: [
        "iogurte-whey-fruta",
        "pao-queijo-frango",
        "overnight-oats",
        "omelete-queijo",
        "omelete-simples",
        "frango-abacate",
      ],
    },
    {
      id: "almoco", tipo: "principal", nome: "Almoço", horario: "14:00",
      opcoes: [
        "arroz-feijao-frango",
        "arroz-feijao-carne",
        "hamburguer-caseiro",
        "prato-gigante-carne",
      ],
    },
    {
      id: "pre-treino", tipo: "pre-treino", nome: "Pré-treino", horario: "16:15",
      opcoes: [
        "aveia-whey-fruta",
        "pao-whey-agua",
        "tapioca-banana-mel",
      ],
    },
    {
      id: "jantar", tipo: "principal", nome: "Jantar", horario: "20:00",
      opcoes: [
        "arroz-feijao-frango",
        "hamburguer-caseiro",
      ],
    },
    {
      id: "ceia", tipo: "ceia", nome: "Ceia", horario: "22:00",
      opcoes: [
        { id: "iogurte-whey-fruta", descricao: "200g iogurte zero gordura · 30g whey · 1 fruta (caseína natural)" },
        "iogurte-whey-leve",
        "omelete-simples",
        "ovos-cozidos-abacate",
        "frango-abacate",
      ],
    },
  ],
}

// ─── Slots comuns a TERCA e SEXTA ────────────────────────────────────────────

const tardeCafe: SlotDoMolde = {
  id: "cafe-da-manha", tipo: "cafe", nome: "Café da manhã", horario: "08:30",
  opcoes: [
    "mingau-aveia-whey-fruta",
    "bolo-microondas",
    "pao-queijo-frango-fruta",
    "pao-ovos-cafe-com-leite",
    "cuscuz-banana-mel",
  ],
}

const tardeLanche: SlotDoMolde = {
  id: "lanche", tipo: "lanche", nome: "Lanche", horario: "12:30",
  opcoes: [
    "iogurte-whey-fruta",
    "sanduiche-pasta-amendoim",
    "omelete-queijo",
    "omelete-simples",
    "frango-abacate",
    "iogurte-castanha-banana",
  ],
}

const tardePreTreino: SlotDoMolde = {
  id: "pre-treino", tipo: "pre-treino", nome: "Pré-treino", horario: "16:15",
  opcoes: [
    { id: "aveia-whey-fruta", descricao: "40g aveia · 30g whey · 1 fruta (antes do JJ das 17h)" },
    "tapioca-banana-mel",
  ],
}

const tardeAlmocoJantar: SlotDoMolde = {
  id: "almoco-jantar", tipo: "principal", nome: "Almoço / Jantar", horario: "18:00",
  opcoes: [
    "arroz-feijao-frango",
    "arroz-feijao-carne",
    "prato-reforcado-carne",
    "macarronada-carne",
    "prato-gigante-carne",
  ],
}

const tardeCeia: SlotDoMolde = {
  id: "ceia", tipo: "ceia", nome: "Ceia", horario: "21:00",
  opcoes: [
    "iogurte-whey-frutas",
    "vitamina-banana-amendoim",
    "omelete-simples",
    "ovos-cozidos-abacate",
    "frango-abacate",
    "iogurte-castanha-banana",
  ],
}

// ─── TERCA — sem pré-treino ──────────────────────────────────────────────────

const MOLDE_TERCA: Molde = {
  id: "TERCA",
  dias: ["Terca"],
  slots: [tardeCafe, tardeLanche, tardeAlmocoJantar, tardeCeia],
}

// ─── SEXTA — pré-treino para o jiu-jítsu das 17h ─────────────────────────────

const MOLDE_SEXTA: Molde = {
  id: "SEXTA",
  dias: ["Sexta"],
  slots: [tardeCafe, tardeLanche, tardePreTreino, tardeAlmocoJantar, tardeCeia],
}

// ─── FIM_DE_SEMANA — Sáb / Dom ───────────────────────────────────────────────
// Sábado: academia à tarde e Refeição Livre no almoço. Domingo usa o mesmo Molde
// (sem padrão próprio documentado, ADR-0012).

const MOLDE_FIM_DE_SEMANA: Molde = {
  id: "FIM_DE_SEMANA",
  dias: ["Sabado", "Domingo"],
  slots: [
    {
      id: "cafe-da-manha", tipo: "cafe", nome: "Café da manhã", horario: "09:00",
      opcoes: [
        { id: "mingau-aveia-whey-fruta", descricao: "55g aveia + 30g whey + 1 fruta" },
        { id: "pao-com-ovos", descricao: "3 ovos + pão francês (50g) + 1 fruta" },
      ],
    },
    {
      id: "almoco", tipo: "principal", nome: "Almoço", horario: "12:00",
      opcoes: [
        { id: "arroz-feijao-frango", descricao: "Arroz (150g) · Feijão (100g) · Frango grelhado (150g) · Salada" },
        "refeicao-livre",
      ],
    },
    {
      id: "lanche-pre-treino", tipo: "pre-treino", nome: "Lanche / Pré-treino", horario: "15:30",
      opcoes: [
        { id: "aveia-whey", descricao: "40g aveia · 30g whey (sem fruta — treino em seguida)" },
      ],
    },
    {
      id: "jantar-ceia", tipo: "principal", nome: "Jantar + Ceia", horario: "20:00",
      opcoes: [
        "jantar-ceia-padrao",
      ],
    },
  ],
}

export const MOLDES_PADRAO: readonly Molde[] = [
  MOLDE_CEDO, MOLDE_TERCA, MOLDE_SEXTA, MOLDE_FIM_DE_SEMANA,
]
