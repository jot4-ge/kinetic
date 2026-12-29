// Banco de Opções — public interface
//
// All other modules (Motor de Geração, seeds, tests) import from "@/banco-opcoes".
// Internal file structure (exercicios.ts, refeicoes.ts) is an implementation detail.

// Flat list for seeding STORE_EXERCICIOS on first launch
export { BANCO_EXERCICIOS } from "./exercicios"

// Named exercise exports for Motor de Geração to reference specific exercises
// by variable (avoiding string ID lookups in hot paths)
export {
  supino_reto_barra,
  supino_inclinado_pesado,
  crucifixo_inclinado,
  peck_deck_volume,
  crossover_alto,
  supino_inclinado_pump,
  crossover_baixo,
  flexao_lenta,
  peck_deck_pump,
  triceps_pulley,
  triceps_testa,
  puxada_larga,
  puxada_neutra,
  remada_curvada,
  remada_unilateral,
  pullover_haltere,
  remada_maquina,
  pullover_polia,
  rosca_direta,
  rosca_concentrada,
  rosca_martelo,
  rosca_21,
  rosca_spider,
  rosca_cabo_unilateral,
  arnold_press,
  elevacao_lateral_drop,
  elevacao_lateral_cabo,
  elevacao_frontal_alt,
  crucifixo_inverso,
  face_pull,
  encolhimento_ombros,
  agachamento_livre,
  leg_press,
  hack_squat,
  cadeira_extensora,
  stiff_romeno,
  mesa_flexora,
  panturrilha_em_pe,
  abdominal_crunch_maquina,
  abdominal_remador,
  prancha_lateral,
  abdominal_infra,
  abdominal_bicicleta,
} from "./exercicios"

// Refeições (ADR-0028): o que comer (Banco), quantas e quando (Moldes) e a função
// que junta os dois nos Perfis de Dia que o Motor de Geração usa.
export { BANCO_REFEICOES } from "./banco-refeicoes"
export type { EntradaDoBanco, TipoDeRefeicao } from "./banco-refeicoes"
export { MOLDES_PADRAO } from "./moldes"
export type { Molde, OpcaoDoSlot, SlotDoMolde } from "./moldes"
export { resolverMoldes } from "./resolver-moldes"
export { criarMolde, restricoesDaRotina, treinoDaRotina } from "./criar-molde"
// A Rotina informada mora em "@/types", como o resto do domínio.
export { LOCAIS_DE_TREINO, MAX_REFEICOES_LIVRES, NIVEIS_DE_EXPERIENCIA, TEMPOS_DE_TREINO } from "@/types"
export type {
  RotinaInformada, RefeicaoLivreInformada, SuplementosInformados, RefeicoesPorDia, IdDeSlotGerado,
  TempoDeTreino, TreinoInformado, LocalDeTreino, NivelDeExperiencia,
} from "@/types"

// Moldes padrão já resolvidos.
export { PERFIS_REFEICAO_PADRAO, REFEICOES_CEDO } from "./refeicoes"

// Week training split — Motor de Geração reads SESSOES_SEMANA to build SessaoTreino[].
export { SESSOES_SEMANA } from "./treinos"
export type { SessaoTreinoTemplate } from "./treinos"

// Divisão de treino pela rotina (ADR-0030): as sessões por número de dias e a
// classificação que diz que exercício serve em cada vaga.
export { ISOLADO_DO_MESMO_GRUPO, VAGAS_DA_SESSAO, sessoesDaSemana } from "./divisoes"
export type { IdDeSessao } from "./divisoes"
export { CLASSIFICACAO_EXERCICIOS } from "./classificacao-exercicios"
export type { PadraoDeMovimento } from "./classificacao-exercicios"

// Default checklist items — product-approved set for new Planos.
export { CHECKLIST_PADRAO, checklistPara } from "./checklist"
