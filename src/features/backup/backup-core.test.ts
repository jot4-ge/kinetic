import { describe, expect, it } from "vitest"
import type {
  AtividadeLivre, AtividadeLivreId, ISODate, ISOTimestamp, Plano, PlanoAtivo, PlanoArquivado, PlanoId,
  RegistroDeAderencia, RegistroDePeso, RegistroId, RegistroPesoId, Usuario,
} from "@/types"
import { construirUsuarioEPlano } from "@/features/onboarding/onboarding-core"
// O texto exato do arquivo fictício de exemplo (o mesmo que o e2e importa).
import textoAtleta from "../../../e2e/fixtures/backup-atleta.json?raw"
import {
  FORMATO_BACKUP, TAMANHO_MAXIMO_BYTES, VERSAO_FORMATO,
  descreverContagens, descreverPeriodo, descreverSemPlano, formatarDia, formatarMomento, lerBackup, montarArquivo, nomeDoArquivo,
  resumirDados, serializarArquivo, verificarTamanho,
  type DadosCrus,
} from "./backup-core"

// Dados fictícios ("Atleta"): duas eras, registros, pesos e atividades.
const d = (s: string) => s as ISODate
const ts = (s: string) => s as ISOTimestamp

function montarDados(): { usuario: Usuario; planos: Plano[]; registros: RegistroDeAderencia[]; pesos: RegistroDePeso[]; atividades: AtividadeLivre[] } {
  const entrada = { nome: "Atleta", peso_kg: 80, altura_cm: 178, idade: 30, sexo: "M" as const, fator_atividade: "ModeramenteAtivo" as const }
  const era1 = construirUsuarioEPlano({ ...entrada, objetivo: "Bulk" }, { gerarId: () => "plano-1", agora: () => new Date("2026-07-06T09:00:00.000Z") })
  const era2 = construirUsuarioEPlano({ ...entrada, objetivo: "Cutting" }, { gerarId: () => "plano-2", agora: () => new Date("2026-11-03T09:00:00.000Z") })
  const arquivado: PlanoArquivado = { ...(era1.plano as PlanoAtivo), vigencia: { status: "arquivado", inicio: d("2026-07-06"), fim: d("2026-11-03") } }
  const registro = (id: string, data: string, planoId: string, extra: Partial<RegistroDeAderencia> = {}): RegistroDeAderencia => ({
    id: id as RegistroId, usuario_id: era2.usuario.id, plano_id: planoId as PlanoId, data: d(data), editado_em: null,
    registros_refeicao: [], agua_consumida_ml: null, treino_realizado: null, jj_realizado: null, checklist: {}, registros_exercicio: [],
    ...extra,
  })
  return {
    usuario: { ...era2.usuario, rotina_treino: { treinos: [{ dia_da_semana: "Segunda", horario: "18:30", duracao_min: 60 }] } },
    planos: [arquivado, era2.plano],
    registros: [
      registro("r1", "2026-07-07", "plano-1", { jj_realizado: true, treino_realizado: true }),
      registro("r2", "2026-12-10", "plano-2", { agua_consumida_ml: 2600, checklist: { agua: true } }),
    ],
    pesos: [
      { id: "p1" as RegistroPesoId, usuario_id: era2.usuario.id, data: d("2026-07-06"), peso_kg: 80, criado_em: ts("2026-07-06T08:00:00.000Z"), editado_em: null },
      { id: "p2" as RegistroPesoId, usuario_id: era2.usuario.id, data: d("2026-12-09"), peso_kg: 78.4, criado_em: ts("2026-12-09T08:00:00.000Z"), editado_em: null },
    ],
    atividades: [
      { id: "a1" as AtividadeLivreId, usuario_id: era2.usuario.id, data: d("2026-12-08"), atividade: { tipo: "JiuJitsu" }, horario: "20:00", duracao_min: 90, criado_em: ts("2026-12-08T21:00:00.000Z"), editado_em: null },
    ],
  }
}

const META = { versaoApp: "1.0.0", exportadoEm: new Date("2026-12-22T18:04:05.000Z"), dbVersion: 3 }

function arquivoComo(mudar: (a: Record<string, unknown>) => void, dados: DadosCrus = montarDados()): string {
  const a = JSON.parse(serializarArquivo(montarArquivo(dados, META).arquivo)) as Record<string, unknown>
  mudar(a)
  return JSON.stringify(a)
}

describe("exportar", () => {
  it("monta o envelope versionado com os objetos como estão", () => {
    const dados = montarDados()
    const { arquivo, problema } = montarArquivo(dados, META)
    expect(problema).toBeNull()
    expect(arquivo).toMatchObject({ formato: FORMATO_BACKUP, versao_formato: VERSAO_FORMATO, versao_app: "1.0.0", exportado_em: "2026-12-22T18:04:05.000Z", db_version: 3 })
    expect(arquivo.dados.planos).toEqual(dados.planos)
  })

  it("objeto do banco fora do schema: aponta o problema (exportar.ts não entrega)", () => {
    const dados = montarDados()
    const { arquivo, problema } = montarArquivo({ ...dados, pesos: [...dados.pesos, { id: "p3", peso_kg: "?" }] }, META)
    expect(arquivo.dados.pesos).toHaveLength(3)
    expect(problema?.tipo).toBe("danificado")
  })

  it("nome do arquivo só com letras, dígitos e hífens", () => {
    expect(nomeDoArquivo(d("2026-12-22"))).toBe("kinetic-backup-2026-12-22.json")
    expect(nomeDoArquivo(d("2026-12-22"))).toMatch(/^[a-z0-9-]+\.json$/)
  })
})

describe("ida e volta", () => {
  it("exportar → ler devolve os mesmos dados, com legados e opcionais ausentes", () => {
    const dados = montarDados()
    const r = lerBackup(serializarArquivo(montarArquivo(dados, META).arquivo))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.conteudo).toEqual(dados)
    expect(r.backup.conteudo.registros[0].jj_realizado).toBe(true)
    expect(r.backup.conteudo.planos.every((p) => p.sessoes_treino.every((s) => s.tem_jj === false))).toBe(true)
    expect(r.backup).toMatchObject({ versaoApp: "1.0.0", exportadoEm: "2026-12-22T18:04:05.000Z" })
  })

  it("sem Rotina e sem nada além do Usuário também vai e volta", () => {
    const { usuario } = montarDados()
    const semRotina = { ...usuario, rotina_treino: undefined, plano_ativo_id: null }
    delete (semRotina as { rotina_treino?: unknown }).rotina_treino
    const dados = { usuario: semRotina, planos: [], registros: [], pesos: [], atividades: [] }
    const r = lerBackup(serializarArquivo(montarArquivo(dados, META).arquivo))
    expect(r.ok && r.backup.conteudo).toEqual(dados)
  })

  it("campo que esta versão não conhece é preservado (grava-se o objeto original)", () => {
    const dados = montarDados()
    const comExtra = { ...dados, registros: [{ ...dados.registros[0], campo_futuro: 7 }, dados.registros[1]] }
    const r = lerBackup(serializarArquivo(montarArquivo(comExtra, META).arquivo))
    expect(r.ok && (r.backup.conteudo.registros[0] as unknown as { campo_futuro: number }).campo_futuro).toBe(7)
  })
})

describe("arquivos que não servem", () => {
  const tipo = (texto: string) => {
    const r = lerBackup(texto)
    return r.ok ? "ok" : r.erro.tipo
  }

  it("vazio, não-JSON e JSON de outra coisa", () => {
    expect(tipo("")).toBe("vazio")
    expect(tipo("   \n")).toBe("vazio")
    expect(tipo("isto não é json")).toBe("nao-e-backup")
    expect(tipo("[1, 2]")).toBe("nao-e-backup")
    expect(tipo(JSON.stringify({ formato: "outro-app", versao_formato: 1 }))).toBe("nao-e-backup")
  })

  it("versão do formato: mais nova pede atualizar; inválida é danificado", () => {
    expect(tipo(arquivoComo((a) => (a.versao_formato = VERSAO_FORMATO + 1)))).toBe("versao-nova")
    expect(lerBackup(arquivoComo((a) => (a.versao_formato = 99)))).toMatchObject({
      ok: false,
      erro: { mensagem: "Este backup foi feito numa versão mais nova do Kinetic. Atualize o app e tente de novo." },
    })
    expect(tipo(arquivoComo((a) => (a.versao_formato = 0)))).toBe("danificado")
    expect(tipo(arquivoComo((a) => (a.versao_formato = "1")))).toBe("danificado")
  })

  it("envelope incompleto, campo faltando e tipo errado", () => {
    expect(tipo(arquivoComo((a) => delete a.exportado_em))).toBe("danificado")
    expect(tipo(arquivoComo((a) => delete a.dados))).toBe("danificado")
    expect(tipo(arquivoComo((a) => ((a.dados as Record<string, unknown>).registros = "x")))).toBe("danificado")
    const semData = lerBackup(arquivoComo((a) => delete ((a.dados as { registros: Record<string, unknown>[] }).registros[0].data)))
    expect(semData).toMatchObject({ ok: false, erro: { tipo: "danificado", mensagem: "O backup está danificado ou incompleto." } })
    expect(!semData.ok && semData.erro.detalhe).toMatch(/^registro 1: data/)
    expect(tipo(arquivoComo((a) => ((a.dados as { pesos: Record<string, unknown>[] }).pesos[0].peso_kg = "80")))).toBe("danificado")
    expect(tipo(arquivoComo((a) => ((a.dados as { usuario: Record<string, unknown> }).usuario.sexo = "X")))).toBe("danificado")
  })

  it("referências quebradas e invariantes", () => {
    const dados = montarDados()
    const inconsistente = (mudar: (x: ReturnType<typeof montarDados>) => DadosCrus) => {
      const r = lerBackup(serializarArquivo(montarArquivo(mudar(montarDados()), META).arquivo))
      return r.ok ? "ok" : `${r.erro.tipo}: ${r.erro.mensagem}`
    }
    expect(inconsistente((x) => ({ ...x, registros: [{ ...x.registros[0], plano_id: "sumiu" as PlanoId }] }))).toBe("ok")
    expect(inconsistente((x) => ({ ...x, planos: [...x.planos, { ...x.planos[1], id: "plano-3" as PlanoId }] }))).toMatch(/mais de um plano ativo/)
    expect(inconsistente((x) => ({ ...x, usuario: { ...x.usuario, plano_ativo_id: "sumiu" as PlanoId } }))).toMatch(/plano atual não está/)
    expect(inconsistente((x) => ({ ...x, pesos: [x.pesos[0], { ...x.pesos[1], data: x.pesos[0].data }] }))).toMatch(/dois pesos no mesmo dia/)
    // Dois Registros na mesma data (duas abas) são aceitos; com o mesmo id, não.
    expect(inconsistente((x) => ({ ...x, registros: [x.registros[0], { ...x.registros[1], data: x.registros[0].data }] }))).toBe("ok")
    expect(inconsistente((x) => ({ ...x, registros: [x.registros[0], x.registros[0]] }))).toMatch(/registros repetidos/)
    expect(inconsistente((x) => ({ ...x, atividades: [x.atividades[0], x.atividades[0]] }))).toMatch(/atividades repetid/)
    expect(inconsistente((x) => ({ ...x, pesos: [{ ...x.pesos[0], usuario_id: "outro" as Usuario["id"] }] }))).toMatch(/outro usuário/)
    expect(inconsistente((x) => ({ ...x, usuario: { ...x.usuario, id: "outro" as Usuario["id"] } }))).toMatch(/não é o deste aparelho/)
    expect(inconsistente(() => dados)).toBe("ok")
  })

  it("tamanho: vazio e acima de 10 MB, antes de ler", () => {
    expect(verificarTamanho(0)?.tipo).toBe("vazio")
    expect(verificarTamanho(TAMANHO_MAXIMO_BYTES + 1)?.tipo).toBe("tamanho")
    expect(verificarTamanho(2_000_000)).toBeNull()
    expect(tipo("x".repeat(TAMANHO_MAXIMO_BYTES + 1))).toBe("tamanho")
  })
})

describe("resumo", () => {
  it("contagens, nome e período (registros, pesos e atividades)", () => {
    const r = resumirDados(montarDados())
    expect(r).toEqual({ nome: "Atleta", planos: 2, registros: 2, pesos: 2, atividades: 1, semPlano: 0, de: "2026-07-06", ate: "2026-12-10" })
    expect(descreverContagens(r)).toBe("2 planos · 2 registros · 2 pesos · 1 atividade")
    expect(descreverPeriodo(r)).toBe("de 6 jul 2026 a 10 dez 2026")
  })

  it("dados crus atuais, sem nada: zero e sem período", () => {
    const r = resumirDados({ usuario: null, planos: [], registros: [], pesos: [], atividades: [] })
    expect(descreverContagens(r)).toBe("0 planos · 0 registros · 0 pesos · 0 atividades")
    expect(descreverPeriodo(r)).toBeNull()
    expect(r.nome).toBeNull()
  })

  it("Registros sem Plano correspondente: contados e avisados", () => {
    const dados = montarDados()
    const orfaos = (n: number) => resumirDados({ ...dados, registros: dados.registros.map((r, i) => (i < n ? { ...r, plano_id: "sumiu" as PlanoId } : r)) })
    expect(descreverSemPlano(orfaos(0))).toBeNull()
    expect(descreverSemPlano(orfaos(1))).toBe("1 registro sem plano correspondente; será importado.")
    expect(descreverSemPlano(orfaos(2))).toBe("2 registros sem plano correspondente; serão importados.")
  })

  it("datas e momento", () => {
    expect(formatarDia(d("2026-07-06"))).toBe("6 jul 2026")
    expect(descreverPeriodo({ nome: null, planos: 0, registros: 1, pesos: 0, atividades: 0, semPlano: 0, de: d("2026-07-06"), ate: d("2026-07-06") })).toBe("em 6 jul 2026")
    const local = new Date(2026, 11, 22, 15, 4)
    expect(formatarMomento(local.toISOString())).toBe("22 dez 2026, 15:04")
  })
})

describe("arquivo fictício de exemplo (e2e/fixtures)", () => {
  it("continua válido para esta versão", () => {
    const r = lerBackup(textoAtleta)
    expect(r.ok ? "ok" : r.erro.detalhe).toBe("ok")
    expect(r.ok && r.backup.conteudo.usuario.nome).toBe("Atleta")
  })
})
