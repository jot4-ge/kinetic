// Núcleo puro do Onboarding — sem React, sem persistência, sem DOM.
//
// Duas responsabilidades, ambas testáveis isoladamente:
//   validarFormulario:      strings cruas do formulário → EntradaCalculo + nome | erros
//   construirUsuarioEPlano: entrada validada + geradores injetados → Usuario + PlanoAtivo
//
// O componente (OnboardingPage) só orquestra: chama estas funções e persiste o
// resultado. Nenhuma regra de domínio vive no componente.

import type {
  UsuarioId, PlanoId, ISOTimestamp,
  ObjetivoDePlano, FatorAtividade,
  Usuario, PlanoAtivo, RotinaDeTreino, RotinaDesejada, RotinaInformada,
} from "@/types"

// ─── Modo do formulário (derivado do estado persistido) ───────────────────────
// O formulário de Plano tem dois modos, decididos NÃO pela URL mas pela
// existência de um Plano Ativo do Usuário (impossível de dessincronizar):
//   "inicial"      — primeiro uso, sem Usuario/Plano ainda: formulário vazio,
//                    submissão gera direto.
//   "regeneracao"  — já há um Plano Ativo: formulário pré-preenchido com os
//                    dados atuais, submissão confirma o arquivamento (ADR-0002)
//                    antes de gerar.
export type ModoFormulario = "inicial" | "regeneracao"
import type { AvisoDaGeracao, EntradaCalculo } from "@/motor-geracao"
import { gerarPlanoComAvisos, IDADE_MINIMA } from "@/motor-geracao"
import { formatarISODate } from "@/utils/data"

// ─── Identidade na Camada 1 (ADR-0014, ADR-0019) ─────────────────────────────
// Camada 1 é single-user por design (contratos.ts: UsuarioRepositorio só expõe
// get-by-id, sem listar). Um id fixo é mais robusto que um id gerado + ponteiro
// em localStorage: sobrevive à limpeza de storage e sempre é recuperável. A
// Camada 2 (multi-user, ADR-0004) substitui isto por identidade real.
export const ID_USUARIO_LOCAL = "usuario-local" as UsuarioId

// email existe no domínio (Usuario) mas não é coletado (ADR-0014, mantido por
// ADR-0019): sem uso até a Camada 2 (login/nuvem). Placeholder válido: .invalid
// é TLD reservado (RFC 2606) — nunca um endereço real. nome, por outro lado,
// passou a ser coletado no onboarding (ADR-0019) — ver validarNome abaixo.
const EMAIL_PLACEHOLDER = "usuario@exemplo.invalid"

// ─── Faixas plausíveis (validação de produto, além do positivo do schema) ─────

export const FAIXA_PESO_KG   = { min: 30, max: 300 } as const
export const FAIXA_ALTURA_CM = { min: 100, max: 250 } as const
export const FAIXA_IDADE     = { min: IDADE_MINIMA, max: 100 } as const
export const NOME_TAMANHO_MAXIMO = 80

export const FATOR_LABEL: Record<FatorAtividade, string> = {
  Sedentario: "Sedentário",
  LevementeAtivo: "Levemente ativo",
  ModeramenteAtivo: "Moderadamente ativo",
  MuitoAtivo: "Muito ativo",
  ExtremamenteAtivo: "Extremamente ativo",
}

// ─── Formulário ───────────────────────────────────────────────────────────────

export interface FormularioBruto {
  nome: string
  peso_kg: string
  altura_cm: string
  idade: string
  sexo: string
  fator_atividade: string
  objetivo: string
}

export const FORMULARIO_VAZIO: FormularioBruto = {
  nome: "",
  peso_kg: "",
  altura_cm: "",
  idade: "",
  sexo: "",
  fator_atividade: "",
  objetivo: "",
}

export type ErrosValidacao = Partial<Record<keyof FormularioBruto, string>>

// Decide o modo do formulário a partir do estado persistido. Só é "regeneracao"
// quando existe um Usuario COM Plano Ativo (plano_ativo_id não nulo); qualquer
// outro caso (sem Usuario, ou Usuario sem Plano) é onboarding "inicial". Deriva
// da realidade persistida — não pode conflitar com o primeiro uso.
export function resolverModo(usuario: Usuario | null): ModoFormulario {
  return usuario && usuario.plano_ativo_id ? "regeneracao" : "inicial"
}

// Mapeia os inputs canônicos do Usuario (fonte da verdade da biometria) de volta
// para strings de formulário, para o modo "regeneracao" abrir pré-preenchido. Os
// números viram string plana ("80"); os enums passam direto (são os próprios
// valores das <option>). O inverso de validarFormulario no que toca aos campos.
export function formularioDeUsuario(usuario: Usuario): FormularioBruto {
  return {
    nome: usuario.nome,
    peso_kg: String(usuario.peso_kg),
    altura_cm: String(usuario.altura_cm),
    idade: String(usuario.idade),
    sexo: usuario.sexo,
    fator_atividade: usuario.fator_atividade,
    objetivo: usuario.objetivo,
  }
}

export type ResultadoValidacao =
  | { ok: true; valor: EntradaCalculo & { nome: string } }
  | { ok: false; erros: ErrosValidacao }

const OBJETIVOS = [
  "Cutting", "Manutencao", "Bulk", "Recomposicao",
] as const satisfies readonly ObjetivoDePlano[]

const FATORES = [
  "Sedentario", "LevementeAtivo", "ModeramenteAtivo", "MuitoAtivo", "ExtremamenteAtivo",
] as const satisfies readonly FatorAtividade[]

function ehObjetivo(v: string): v is ObjetivoDePlano {
  return (OBJETIVOS as readonly string[]).includes(v)
}

function ehFator(v: string): v is FatorAtividade {
  return (FATORES as readonly string[]).includes(v)
}

// Aceita vírgula como separador decimal (padrão pt-BR). "" e não-numérico são
// distinguidos pelo chamador via o valor de retorno.
function parseNumero(bruto: string): number | null {
  const limpo = bruto.trim().replace(",", ".")
  if (limpo === "") return null
  const n = Number(limpo)
  return Number.isFinite(n) ? n : null
}

// Valida um campo numérico contra vazio / não-numérico / faixa. Tom de voz do
// brand §3: direto, imperativo, sem "por favor", sem exclamação.
function validarNumero(
  bruto: string,
  rotulo: string,
  faixa: { min: number; max: number },
  opcoes: { inteiro?: boolean } = {},
): { valor: number } | { erro: string } {
  if (bruto.trim() === "") return { erro: `Informe ${rotulo}.` }
  const n = parseNumero(bruto)
  if (n === null) return { erro: "Use apenas números." }
  if (opcoes.inteiro && !Number.isInteger(n)) return { erro: "Use um número inteiro." }
  if (n < faixa.min || n > faixa.max) {
    return { erro: `Valor fora da faixa (${faixa.min}–${faixa.max}).` }
  }
  return { valor: n }
}

// Nome é a única identificação coletada nesta fase (ADR-0019): trim + não-vazio
// + limite de tamanho. Tom de voz do brand §3: direto, sem "por favor".
function validarNome(bruto: string): { valor: string } | { erro: string } {
  const nome = bruto.trim()
  if (nome === "") return { erro: "Informe seu nome." }
  if (nome.length > NOME_TAMANHO_MAXIMO) {
    return { erro: `Nome muito longo (máx. ${NOME_TAMANHO_MAXIMO} caracteres).` }
  }
  return { valor: nome }
}

export function validarFormulario(form: FormularioBruto): ResultadoValidacao {
  const erros: ErrosValidacao = {}

  const nome = validarNome(form.nome)
  if ("erro" in nome) erros.nome = nome.erro

  const peso = validarNumero(form.peso_kg, "o peso em kg", FAIXA_PESO_KG)
  if ("erro" in peso) erros.peso_kg = peso.erro

  const altura = validarNumero(form.altura_cm, "a altura em cm", FAIXA_ALTURA_CM)
  if ("erro" in altura) erros.altura_cm = altura.erro

  const idade = validarNumero(form.idade, "a idade", FAIXA_IDADE, { inteiro: true })
  if ("erro" in idade) erros.idade = idade.erro

  if (form.sexo !== "M" && form.sexo !== "F") erros.sexo = "Selecione o sexo."
  if (!ehFator(form.fator_atividade)) erros.fator_atividade = "Selecione o nível de atividade."
  if (!ehObjetivo(form.objetivo)) erros.objetivo = "Selecione o objetivo."

  if (Object.keys(erros).length > 0) return { ok: false, erros }

  // Todos os ramos acima passaram — os campos numéricos têm `valor`, os enums
  // foram estreitados pelos type guards.
  return {
    ok: true,
    valor: {
      nome: (nome as { valor: string }).valor,
      peso_kg: (peso as { valor: number }).valor,
      altura_cm: (altura as { valor: number }).valor,
      idade: (idade as { valor: number }).valor,
      sexo: form.sexo as "M" | "F",
      fator_atividade: form.fator_atividade as FatorAtividade,
      objetivo: form.objetivo as ObjetivoDePlano,
    },
  }
}

// ─── Construção do Usuario + PlanoAtivo ──────────────────────────────────────

export interface DepsConstrucao {
  gerarId: () => string
  agora: () => Date
}

// A rotina que o Motor recebe: a desejada mais o horário de treino, que só mora na
// Rotina de treino (ADR-0032). Horário de um dia sem treino fica de fora.
export function comHorarioDeTreino(rotina: RotinaDesejada, agenda?: RotinaDeTreino): RotinaInformada {
  const doDia = (agenda?.treinos ?? []).filter(t => rotina.dias_treino.includes(t.dia_da_semana))
  if (doDia.length === 0) return rotina
  return { ...rotina, horario_treino: Object.fromEntries(doDia.map(t => [t.dia_da_semana, t.horario])) }
}

// `atual` é o Usuario já gravado (null no primeiro uso): gerar de novo troca só o
// que vem do formulário e o Plano ativo. O resto, como a Rotina de treino
// (ADR-0021) e o criado_em, continua como estava.
//
// Com `rotina` (ADR-0032), o Usuario guarda a desejada, e o Plano, a que o Motor
// recebeu. Sem ela, o Plano sai do cronograma padrão e não ganha o campo.
//
// Com `agenda`, a Rotina de treino passa a ser ela (ADR-0033): no primeiro uso não
// há Usuario de onde tirá-la. Sem ela, vale a de `atual`.
export function construirUsuarioEPlano(
  entrada: EntradaCalculo & { nome: string },
  deps: DepsConstrucao,
  atual: Usuario | null = null,
  rotina?: RotinaDesejada,
  agenda: RotinaDeTreino | undefined = atual?.rotina_treino,
): { usuario: Usuario; plano: PlanoAtivo; avisos: readonly AvisoDaGeracao[] } {
  const criado_em = deps.agora().toISOString() as ISOTimestamp
  const inicio = formatarISODate(deps.agora())
  const planoId = deps.gerarId() as PlanoId

  // Sem rotina, o Motor usa o cronograma padrão. Os avisos vão para a tela e não
  // são gravados (ADR-0029).
  const informada = rotina && comHorarioDeTreino(rotina, agenda)
  const { plano: conteudo, avisos } = gerarPlanoComAvisos(informada ? { ...entrada, rotina: informada } : entrada)

  const plano: PlanoAtivo = {
    ...conteudo,
    id: planoId,
    usuario_id: ID_USUARIO_LOCAL,
    autor_id: ID_USUARIO_LOCAL, // ADR-0004: autoria = posse na Camada 1
    criado_em,
    vigencia: { status: "ativo", inicio },
    ...(informada && { rotina_informada: informada }),
  }

  const usuario: Usuario = {
    ...(atual ?? { id: ID_USUARIO_LOCAL, email: EMAIL_PLACEHOLDER, criado_em }),
    nome: entrada.nome,
    peso_kg: entrada.peso_kg,
    altura_cm: entrada.altura_cm,
    idade: entrada.idade,
    sexo: entrada.sexo,
    fator_atividade: entrada.fator_atividade,
    // O que a pessoa pediu; o Plano grava o efetivo (menor de 18, ADR-0029).
    objetivo: entrada.objetivo,
    plano_ativo_id: planoId,
    ...(rotina && { rotina_informada: rotina }),
    ...(agenda && { rotina_treino: agenda }),
  }

  return { usuario, plano, avisos }
}
