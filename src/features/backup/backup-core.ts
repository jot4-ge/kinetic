// Backup — núcleo puro (ADR-0026): montar o arquivo, ler e validar, resumir.
//
// O arquivo é um JSON versionado com todo o conteúdo do Usuário. Os objetos
// vão e voltam COMO ESTÃO: a exportação recebe os objetos crus do banco
// (backup.lerTudo) e a importação valida cada um com os schemas do domínio,
// mas devolve o objeto original — não a saída do parse, que descartaria campos
// que esta versão não conhece. Nada aqui toca o banco, a rede ou o relógio.

import {
  atividadeLivreSchema,
  planoSchema,
  registroDeAderenciaSchema,
  registroDePesoSchema,
  usuarioSchema,
  type AtividadeLivre,
  type ISODate,
  type Plano,
  type RegistroDeAderencia,
  type RegistroDePeso,
  type Usuario,
} from "@/types"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { MES_CURTO } from "@/features/hoje/painel-core"

export const FORMATO_BACKUP = "kinetic-backup"
/** Versão do formato que este app escreve e a mais nova que ele lê. */
export const VERSAO_FORMATO = 1
/** Limite do arquivo lido (um ano de uso fica perto de 0,7 MB). */
export const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024

/** Os objetos como estão no banco, sem validação (backup.lerTudo). */
export interface DadosCrus {
  readonly usuario: unknown
  readonly planos: readonly unknown[]
  readonly registros: readonly unknown[]
  readonly pesos: readonly unknown[]
  readonly atividades: readonly unknown[]
}

/** O conteúdo já validado (os objetos originais, com os tipos do domínio). */
export interface ConteudoDoBackup {
  readonly usuario: Usuario
  readonly planos: readonly Plano[]
  readonly registros: readonly RegistroDeAderencia[]
  readonly pesos: readonly RegistroDePeso[]
  readonly atividades: readonly AtividadeLivre[]
}

export interface ArquivoDeBackup {
  readonly formato: typeof FORMATO_BACKUP
  readonly versao_formato: number
  readonly versao_app: string
  readonly exportado_em: string
  readonly db_version: number
  readonly dados: DadosCrus
}

export interface BackupLido {
  readonly versaoApp: string
  readonly exportadoEm: string
  readonly conteudo: ConteudoDoBackup
}

export type TipoDeErro = "vazio" | "tamanho" | "nao-e-backup" | "versao-nova" | "danificado" | "inconsistente"

export interface ErroDeBackup {
  readonly tipo: TipoDeErro
  /** Para a tela: curta, em português, sem jargão. */
  readonly mensagem: string
  /** Para testes e depuração (qual item, qual campo); não vai para a tela. */
  readonly detalhe?: string
}

export type ResultadoDaLeitura = { readonly ok: true; readonly backup: BackupLido } | { readonly ok: false; readonly erro: ErroDeBackup }
type ResultadoDosDados = { readonly ok: true; readonly conteudo: ConteudoDoBackup } | { readonly ok: false; readonly erro: ErroDeBackup }

const MENSAGEM: Record<TipoDeErro, string> = {
  vazio: "O arquivo está vazio.",
  tamanho: "O arquivo é grande demais para um backup do Kinetic (máximo de 10 MB).",
  "nao-e-backup": "Este arquivo não é um backup do Kinetic.",
  "versao-nova": "Este backup foi feito numa versão mais nova do Kinetic. Atualize o app e tente de novo.",
  danificado: "O backup está danificado ou incompleto.",
  inconsistente: "O backup tem dados inconsistentes.",
}

const erro = (tipo: TipoDeErro, detalhe?: string, mensagem = MENSAGEM[tipo]): ErroDeBackup => ({ tipo, mensagem, detalhe })

// ─── Exportar ────────────────────────────────────────────────────────────────

export interface MetaDaExportacao {
  readonly versaoApp: string
  readonly exportadoEm: Date
  readonly dbVersion: number
}

/**
 * Monta o arquivo com os objetos crus. `problema` diz se o próprio arquivo não
 * passaria na importação; nesse caso exportar.ts não o entrega: o que o app
 * exporta, o app importa (ADR-0026).
 */
export function montarArquivo(dados: DadosCrus, meta: MetaDaExportacao): { arquivo: ArquivoDeBackup; problema: ErroDeBackup | null } {
  const arquivo: ArquivoDeBackup = {
    formato: FORMATO_BACKUP,
    versao_formato: VERSAO_FORMATO,
    versao_app: meta.versaoApp,
    exportado_em: meta.exportadoEm.toISOString(),
    db_version: meta.dbVersion,
    dados: {
      usuario: dados.usuario,
      planos: [...dados.planos],
      registros: [...dados.registros],
      pesos: [...dados.pesos],
      atividades: [...dados.atividades],
    },
  }
  const validacao = validarDados(arquivo.dados)
  return { arquivo, problema: validacao.ok ? null : validacao.erro }
}

/** JSON legível (indentado): o arquivo é do Usuário, pode ser aberto num editor. */
export function serializarArquivo(arquivo: ArquivoDeBackup): string {
  return `${JSON.stringify(arquivo, null, 2)}\n`
}

/** "kinetic-backup-2026-12-22.json": só letras, dígitos e hífens. */
export function nomeDoArquivo(hoje: ISODate): string {
  return `kinetic-backup-${hoje}.json`
}

// ─── Importar ────────────────────────────────────────────────────────────────

/** Antes de ler o conteúdo: o tamanho do arquivo escolhido. */
export function verificarTamanho(bytes: number): ErroDeBackup | null {
  if (bytes === 0) return erro("vazio")
  if (bytes > TAMANHO_MAXIMO_BYTES) return erro("tamanho")
  return null
}

const ehVersaoDeFormato = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0

// Migrações do formato: a chave é a versão de ORIGEM; cada função leva os
// `dados` dessa versão à seguinte. Vazio enquanto só existe a versão 1.
const MIGRACOES: Record<number, (dados: unknown) => unknown> = {}

/** Lê o texto do arquivo e valida tudo, sem tocar no banco. */
export function lerBackup(texto: string): ResultadoDaLeitura {
  if (texto.trim() === "") return { ok: false, erro: erro("vazio") }
  if (texto.length > TAMANHO_MAXIMO_BYTES) return { ok: false, erro: erro("tamanho") }

  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return { ok: false, erro: erro("nao-e-backup", "não é JSON") }
  }
  if (!ehObjeto(bruto) || bruto.formato !== FORMATO_BACKUP) {
    return { ok: false, erro: erro("nao-e-backup", "formato ausente ou desconhecido") }
  }
  const versao = bruto.versao_formato
  if (!ehVersaoDeFormato(versao)) {
    return { ok: false, erro: erro("danificado", "versao_formato inválida") }
  }
  if (versao > VERSAO_FORMATO) {
    return { ok: false, erro: erro("versao-nova", `versao_formato ${versao} > ${VERSAO_FORMATO}`) }
  }
  if (typeof bruto.versao_app !== "string" || typeof bruto.exportado_em !== "string" || Number.isNaN(Date.parse(bruto.exportado_em))) {
    return { ok: false, erro: erro("danificado", "versao_app ou exportado_em inválido") }
  }

  let dados: unknown = bruto.dados
  for (let v = versao; v < VERSAO_FORMATO; v++) {
    const migrar = MIGRACOES[v]
    if (!migrar) return { ok: false, erro: erro("danificado", `sem migração do formato ${v}`) }
    dados = migrar(dados)
  }

  const validacao = validarDados(dados)
  if (!validacao.ok) return validacao
  return { ok: true, backup: { versaoApp: bruto.versao_app, exportadoEm: bruto.exportado_em, conteudo: validacao.conteudo } }
}

const COLECOES = [
  { chave: "planos", rotulo: "plano", schema: planoSchema },
  { chave: "registros", rotulo: "registro", schema: registroDeAderenciaSchema },
  { chave: "pesos", rotulo: "peso", schema: registroDePesoSchema },
  { chave: "atividades", rotulo: "atividade", schema: atividadeLivreSchema },
] as const

/** Valida os `dados` (schemas e referências); devolve os objetos originais. */
export function validarDados(dados: unknown): ResultadoDosDados {
  if (!ehObjeto(dados)) return { ok: false, erro: erro("danificado", "dados ausentes") }
  const usuarioValido = usuarioSchema.safeParse(dados.usuario)
  if (!usuarioValido.success) return { ok: false, erro: erro("danificado", `usuario: ${primeiroProblema(usuarioValido.error)}`) }

  for (const { chave, rotulo, schema } of COLECOES) {
    const lista = dados[chave]
    if (!Array.isArray(lista)) return { ok: false, erro: erro("danificado", `${chave} não é uma lista`) }
    for (let i = 0; i < lista.length; i++) {
      const r = schema.safeParse(lista[i])
      if (!r.success) return { ok: false, erro: erro("danificado", `${rotulo} ${i + 1}: ${primeiroProblema(r.error)}`) }
    }
  }

  const conteudo = dados as unknown as ConteudoDoBackup
  const inconsistencia = conferirReferencias(conteudo)
  if (inconsistencia) return { ok: false, erro: erro("inconsistente", inconsistencia, `${MENSAGEM.inconsistente} ${inconsistencia}`) }
  return { ok: true, conteudo }
}

// Referências e invariantes (ADR-0026, item 4). Devolve a frase da tela.
function conferirReferencias(c: ConteudoDoBackup): string | null {
  const usuarioId = c.usuario.id
  if (usuarioId !== ID_USUARIO_LOCAL) return "O usuário do arquivo não é o deste aparelho."

  const colecoes: readonly { lista: readonly { id: string; usuario_id: string }[]; nome: string }[] = [
    { lista: c.planos, nome: "plano" },
    { lista: c.registros, nome: "registro" },
    { lista: c.pesos, nome: "peso" },
    { lista: c.atividades, nome: "atividade" },
  ]
  for (const { lista, nome } of colecoes) {
    if (lista.some((x) => x.usuario_id !== usuarioId)) return `Um ${nome} é de outro usuário.`
    if (new Set(lista.map((x) => x.id)).size !== lista.length) return `Há ${nome}s repetidos.`
  }

  const planos = new Set(c.planos.map((p) => p.id))
  // Registro de um Plano que não existe é aceito: as telas o tratam como dia sem
  // plano. O resumo conta quantos são (semPlano) e a tela avisa.
  if (c.planos.filter((p) => p.vigencia.status === "ativo").length > 1) return "Há mais de um plano ativo."
  if (c.usuario.plano_ativo_id !== null && !planos.has(c.usuario.plano_ativo_id)) return "O plano atual não está no arquivo."
  // Mais de um Registro na mesma data é aceito: o app produz isso (duas abas
  // abertas num dia sem Registro) e o suporta. O peso é único por data (ADR-0018).
  if (new Set(c.pesos.map((p) => p.data)).size !== c.pesos.length) return "Há dois pesos no mesmo dia."
  return null
}

// ─── Resumo ──────────────────────────────────────────────────────────────────

export interface ResumoDoBackup {
  readonly nome: string | null
  readonly planos: number
  readonly registros: number
  readonly pesos: number
  readonly atividades: number
  /** Registros cujo Plano não está nos dados (aceitos, com aviso). */
  readonly semPlano: number
  /** Primeiro e último dia com Registro, peso ou atividade; null sem nenhum. */
  readonly de: ISODate | null
  readonly ate: ISODate | null
}

/** Contagens de dados crus (os atuais, no aviso) ou validados (o arquivo). */
export function resumirDados(dados: DadosCrus | ConteudoDoBackup): ResumoDoBackup {
  const usuario = dados.usuario
  const nome = ehObjeto(usuario) && typeof usuario.nome === "string" ? usuario.nome : null
  const datas = [...dados.registros, ...dados.pesos, ...dados.atividades]
    .map((x) => (ehObjeto(x) && typeof x.data === "string" ? (x.data as ISODate) : null))
    .filter((d): d is ISODate => d !== null)
    .sort()
  const planos = new Set(dados.planos.map((p) => (ehObjeto(p) ? p.id : undefined)))
  return {
    nome,
    planos: dados.planos.length,
    registros: dados.registros.length,
    pesos: dados.pesos.length,
    atividades: dados.atividades.length,
    semPlano: dados.registros.filter((r) => ehObjeto(r) && !planos.has(r.plano_id)).length,
    de: datas[0] ?? null,
    ate: datas[datas.length - 1] ?? null,
  }
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** "3 planos · 159 registros · 42 pesos · 18 atividades". */
export function descreverContagens(r: ResumoDoBackup): string {
  return [
    contar(r.planos, "plano", "planos"),
    contar(r.registros, "registro", "registros"),
    contar(r.pesos, "peso", "pesos"),
    contar(r.atividades, "atividade", "atividades"),
  ].join(" · ")
}

/** O aviso do resumo e da exportação; null quando todo Registro tem Plano. */
export function descreverSemPlano(r: Pick<ResumoDoBackup, "semPlano">): string | null {
  if (r.semPlano === 0) return null
  return r.semPlano === 1
    ? "1 registro sem plano correspondente; será importado."
    : `${r.semPlano} registros sem plano correspondente; serão importados.`
}

/** "6 jul 2026" */
export function formatarDia(data: ISODate): string {
  const [ano, mes, dia] = data.split("-").map(Number)
  return `${dia} ${MES_CURTO[mes - 1]} ${ano}`
}

/** "de 6 jul 2026 a 11 dez 2026"; um dia só: "em 6 jul 2026"; sem dias: null. */
export function descreverPeriodo(r: ResumoDoBackup): string | null {
  if (!r.de || !r.ate) return null
  return r.de === r.ate ? `em ${formatarDia(r.de)}` : `de ${formatarDia(r.de)} a ${formatarDia(r.ate)}`
}

/** "22 dez 2026, 15:04" no fuso do aparelho. */
export function formatarMomento(iso: string): string {
  const d = new Date(iso)
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${d.getDate()} ${MES_CURTO[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`
}

// ─── Auxiliares ──────────────────────────────────────────────────────────────

function ehObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x)
}

function primeiroProblema(e: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }): string {
  const p = e.issues[0]
  return p ? `${p.path.map(String).join(".") || "(raiz)"}: ${p.message}` : "inválido"
}
