// Classificação dos exercícios (ADR-0030): que movimento é, onde dá para fazer e a
// partir de que experiência. Fica fora do tipo `Exercicio`, que é gravado no
// aparelho: aqui é só dado do Motor.
//
// ⚠ PROVISÓRIA: padrão, local e nível são escolha de produto e precisam da revisão
// de um profissional de educação física antes do uso por terceiros.
//
// Quem a lê é a divisão de treino pela rotina (criarDivisao, no Motor).

// Quem disputa a mesma vaga numa sessão. "posterior" = posterior de coxa.
export type PadraoDeMovimento =
  | "peito-composto" | "peito-isolado" | "triceps"
  | "costas-vertical" | "costas-horizontal" | "costas-isolado" | "biceps"
  | "ombro-composto" | "ombro-isolado" | "ombro-posterior" | "trapezio"
  | "quadriceps-composto" | "quadriceps-isolado"
  | "posterior-composto" | "posterior-isolado" | "panturrilha"
  | "abdomen"

// Do mais equipado ao menos. "casa-halteres" = halteres e banco.
export type LocalDeTreino = "academia" | "casa-halteres" | "casa-sem-equipamento"
export const LOCAIS_DE_TREINO: readonly LocalDeTreino[] = ["academia", "casa-halteres", "casa-sem-equipamento"]

export type NivelDeExperiencia = "iniciante" | "intermediario" | "avancado"
export const NIVEIS_DE_EXPERIENCIA: readonly NivelDeExperiencia[] = ["iniciante", "intermediario", "avancado"]

export interface ClassificacaoDeExercicio {
  readonly padrao: PadraoDeMovimento
  readonly local: LocalDeTreino      // o menos equipado em que dá para fazer
  readonly nivel: NivelDeExperiencia // o menor nível que o recebe
}

// Por ExercicioId.
export const CLASSIFICACAO_EXERCICIOS: Readonly<Record<string, ClassificacaoDeExercicio>> = {
  "supino-reto-barra":        { padrao: "peito-composto",       local: "academia",              nivel: "intermediario" },
  "supino-inclinado-pesado":  { padrao: "peito-composto",       local: "casa-halteres",         nivel: "iniciante" },
  "crucifixo-inclinado":      { padrao: "peito-isolado",        local: "casa-halteres",         nivel: "intermediario" },
  "peck-deck-volume":         { padrao: "peito-isolado",        local: "academia",              nivel: "iniciante" },
  "crossover-alto":           { padrao: "peito-isolado",        local: "academia",              nivel: "intermediario" },
  "supino-inclinado-pump":    { padrao: "peito-composto",       local: "casa-halteres",         nivel: "iniciante" },
  "crossover-baixo":          { padrao: "peito-isolado",        local: "academia",              nivel: "intermediario" },
  "flexao-lenta":             { padrao: "peito-composto",       local: "casa-sem-equipamento",  nivel: "intermediario" },
  "peck-deck-pump":           { padrao: "peito-isolado",        local: "academia",              nivel: "iniciante" },
  "triceps-pulley-corda":     { padrao: "triceps",              local: "academia",              nivel: "iniciante" },
  "triceps-testa":            { padrao: "triceps",              local: "casa-halteres",         nivel: "iniciante" },
  "puxada-larga":             { padrao: "costas-vertical",      local: "academia",              nivel: "iniciante" },
  "puxada-neutra-fechada":    { padrao: "costas-vertical",      local: "academia",              nivel: "iniciante" },
  "remada-curvada":           { padrao: "costas-horizontal",    local: "academia",              nivel: "intermediario" },
  "remada-unilateral":        { padrao: "costas-horizontal",    local: "casa-halteres",         nivel: "iniciante" },
  "pullover-haltere":         { padrao: "costas-isolado",       local: "casa-halteres",         nivel: "intermediario" },
  "remada-maquina":           { padrao: "costas-horizontal",    local: "academia",              nivel: "iniciante" },
  "pullover-polia":           { padrao: "costas-isolado",       local: "academia",              nivel: "iniciante" },
  "rosca-direta-barra":       { padrao: "biceps",               local: "academia",              nivel: "iniciante" },
  "rosca-concentrada":        { padrao: "biceps",               local: "casa-halteres",         nivel: "iniciante" },
  "rosca-martelo":            { padrao: "biceps",               local: "casa-halteres",         nivel: "iniciante" },
  "rosca-21-barra":           { padrao: "biceps",               local: "academia",              nivel: "intermediario" },
  "rosca-spider-curl":        { padrao: "biceps",               local: "casa-halteres",         nivel: "intermediario" },
  "rosca-cabo-unilateral":    { padrao: "biceps",               local: "academia",              nivel: "iniciante" },
  "arnold-press":             { padrao: "ombro-composto",       local: "casa-halteres",         nivel: "intermediario" },
  "elevacao-lateral-drop":    { padrao: "ombro-isolado",        local: "casa-halteres",         nivel: "avancado" },
  "elevacao-lateral-cabo":    { padrao: "ombro-isolado",        local: "academia",              nivel: "iniciante" },
  "elevacao-frontal-alt":     { padrao: "ombro-isolado",        local: "casa-halteres",         nivel: "iniciante" },
  "crucifixo-inverso":        { padrao: "ombro-posterior",      local: "casa-halteres",         nivel: "iniciante" },
  "face-pull":                { padrao: "ombro-posterior",      local: "academia",              nivel: "iniciante" },
  "encolhimento-ombros":      { padrao: "trapezio",             local: "casa-halteres",         nivel: "iniciante" },
  "agachamento-livre":        { padrao: "quadriceps-composto",  local: "academia",              nivel: "intermediario" },
  "leg-press-45":             { padrao: "quadriceps-composto",  local: "academia",              nivel: "iniciante" },
  "hack-squat":               { padrao: "quadriceps-composto",  local: "academia",              nivel: "intermediario" },
  "cadeira-extensora":        { padrao: "quadriceps-isolado",   local: "academia",              nivel: "iniciante" },
  "stiff-romeno":             { padrao: "posterior-composto",   local: "academia",              nivel: "intermediario" },
  "mesa-flexora":             { padrao: "posterior-isolado",    local: "academia",              nivel: "iniciante" },
  // O nome prescreve carga: só no nível avançado, que menor não recebe (PR 4d).
  "panturrilha-em-pe":        { padrao: "panturrilha",          local: "academia",              nivel: "avancado" },
  "abdominal-crunch-maquina": { padrao: "abdomen",              local: "academia",              nivel: "iniciante" },
  "abdominal-remador":        { padrao: "abdomen",              local: "casa-sem-equipamento",  nivel: "intermediario" },
  "prancha-lateral":          { padrao: "abdomen",              local: "casa-sem-equipamento",  nivel: "iniciante" },
  "abdominal-infra":          { padrao: "abdomen",              local: "casa-sem-equipamento",  nivel: "iniciante" },
  "abdominal-bicicleta":      { padrao: "abdomen",              local: "casa-sem-equipamento",  nivel: "iniciante" },
  // Curadoria do PR 4d.
  "agachamento-goblet":       { padrao: "quadriceps-composto",  local: "casa-halteres",         nivel: "iniciante" },
  "subida-no-banco":          { padrao: "quadriceps-composto",  local: "casa-halteres",         nivel: "iniciante" },
  "afundo-halteres":          { padrao: "quadriceps-composto",  local: "casa-halteres",         nivel: "iniciante" },
  "agachamento-bulgaro":      { padrao: "quadriceps-composto",  local: "casa-halteres",         nivel: "intermediario" },
  "cadeira-na-parede":        { padrao: "quadriceps-isolado",   local: "casa-sem-equipamento",  nivel: "iniciante" },
  "stiff-halteres":           { padrao: "posterior-composto",   local: "casa-halteres",         nivel: "iniciante" },
  "stiff-uma-perna":          { padrao: "posterior-composto",   local: "casa-halteres",         nivel: "intermediario" },
  "cadeira-flexora":          { padrao: "posterior-isolado",    local: "academia",              nivel: "iniciante" },
  "flexora-deslizante":       { padrao: "posterior-isolado",    local: "casa-sem-equipamento",  nivel: "iniciante" },
  "panturrilha-maquina":      { padrao: "panturrilha",          local: "academia",              nivel: "iniciante" },
  "panturrilha-halteres":     { padrao: "panturrilha",          local: "casa-halteres",         nivel: "iniciante" },
  "panturrilha-uma-perna":    { padrao: "panturrilha",          local: "casa-sem-equipamento",  nivel: "iniciante" },
  "remada-dois-halteres":     { padrao: "costas-horizontal",    local: "casa-halteres",         nivel: "iniciante" },
  "remada-apoiada":           { padrao: "costas-horizontal",    local: "casa-halteres",         nivel: "iniciante" },
  "pullover-chao":            { padrao: "costas-isolado",       local: "casa-halteres",         nivel: "iniciante" },
  "rosca-direta-halteres":    { padrao: "biceps",               local: "casa-halteres",         nivel: "iniciante" },
  "triceps-frances":          { padrao: "triceps",              local: "casa-halteres",         nivel: "iniciante" },
  "triceps-coice":            { padrao: "triceps",              local: "casa-halteres",         nivel: "iniciante" },
  "crucifixo-reto":           { padrao: "peito-isolado",        local: "casa-halteres",         nivel: "iniciante" },
  "desenvolvimento-halteres": { padrao: "ombro-composto",       local: "casa-halteres",         nivel: "iniciante" },
}
