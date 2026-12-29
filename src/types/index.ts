// Public interface for src/types/.
// All other modules import from "@/types", not from individual files.

export * from "./domain"
export {
  // Schemas (for callers that need to compose validation)
  repeticaoSchema,
  macrosSchema,
  exercicioSchema,
  opcaoDeRefeicaoSchema,
  refeicaoSchema,
  perfilDeRefeicaoSchema,
  opcaoDeExercicioSchema,
  slotDeExercicioSchema,
  sessaoTreinoSchema,
  checklistItemTemplateSchema,
  periodoDeVigenciaSchema,
  planoAtivoSchema,
  planoArquivadoSchema,
  planoSchema,
  usuarioSchema,
  rotinaInformadaSchema,
  rotinaDesejadaSchema,
  registroDeRefeicaoSchema,
  registroDeExercicioSchema,
  registroDeAderenciaSchema,
  registroDePesoSchema,
  treinoNaRotinaSchema,
  rotinaDeTreinoSchema,
  tipoAtividadeLivreSchema,
  atividadeLivreSchema,
  DURACAO_MIN_MINIMA,
  DURACAO_MIN_MAXIMA,
  NOME_OUTRA_MAX,
  // Parse functions (primary interface for src/persistencia/)
  parseUsuario,
  parsePlano,
  conferirRotinaInformada,
  parseExercicio,
  parseRegistroDeAderencia,
  parseRegistroDePeso,
  parseAtividadeLivre,
} from "./schema"
