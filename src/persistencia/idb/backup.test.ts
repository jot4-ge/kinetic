// BackupRepositorio no IdbAdapter (ADR-0026), sobre fake-indexeddb.
// Cada teste abre um banco com nome próprio (sem estado entre testes).
import "fake-indexeddb/auto"
import { describe, expect, it, vi } from "vitest"
import { openDb } from "./db"
import { createIdbAdapter } from "./adapter"
import type { ConteudoParaGravar } from "../contratos"
import type {
  AtividadeLivreId, ISODate, ISOTimestamp, PlanoAtivo, PlanoId, RegistroDeAderencia, RegistroId, RegistroPesoId, RotinaDesejada,
  Usuario,
} from "@/types"
import { construirUsuarioEPlano, ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import { openDB } from "idb"
import { lerBackup, montarArquivo, serializarArquivo } from "@/features/backup/backup-core"
import { exportarBackup } from "@/features/backup/exportar"
import type { Entrega } from "@/features/backup/entregar"

let contador = 0
async function abrir() {
  const db = await openDb(`test-backup-${++contador}`)
  return { db, adapter: createIdbAdapter(db) }
}

const d = (s: string) => s as ISODate
const ts = (s: string) => s as ISOTimestamp

function conteudo(nome: string, planoId: string, dias: string[]): ConteudoParaGravar {
  const { usuario, plano } = construirUsuarioEPlano(
    { nome, peso_kg: 80, altura_cm: 178, idade: 30, sexo: "M", fator_atividade: "ModeramenteAtivo", objetivo: "Cutting" },
    { gerarId: () => planoId, agora: () => new Date("2026-11-03T09:00:00.000Z") },
  )
  const registro = (data: string): RegistroDeAderencia => ({
    id: `${planoId}-${data}` as RegistroId, usuario_id: usuario.id, plano_id: plano.id, data: d(data), editado_em: null,
    registros_refeicao: [], agua_consumida_ml: 2000, treino_realizado: true, jj_realizado: null, checklist: {}, registros_exercicio: [],
  })
  return {
    usuario,
    planos: [plano as PlanoAtivo],
    registros: dias.map(registro),
    pesos: dias.map((data, i) => ({
      id: `peso-${planoId}-${i}` as RegistroPesoId, usuario_id: usuario.id, data: d(data), peso_kg: 80 - i, criado_em: ts(`${data}T08:00:00.000Z`), editado_em: null,
    })),
    atividades: [
      { id: `ativ-${planoId}` as AtividadeLivreId, usuario_id: usuario.id, data: d(dias[0]), atividade: { tipo: "Corrida" }, horario: "07:00", duracao_min: 30, criado_em: ts(`${dias[0]}T09:00:00.000Z`), editado_em: null },
    ],
  }
}

describe("BackupRepositorio (IndexedDB)", () => {
  it("lerTudo devolve os objetos crus do Usuário; vazio sem Usuário", async () => {
    const { adapter } = await abrir()
    expect(await adapter.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ usuario: null, planos: [], registros: [], pesos: [], atividades: [] })

    const c = conteudo("Atleta", "plano-a", ["2026-12-01", "2026-12-02"])
    await adapter.backup.substituirTudo(c)
    const lido = await adapter.backup.lerTudo(ID_USUARIO_LOCAL)
    expect(lido).toEqual({ ...c })
  })

  it("lerTudo preserva campos que o schema não conhece (sem parse)", async () => {
    const { db, adapter } = await abrir()
    const c = conteudo("Atleta", "plano-a", ["2026-12-01"])
    await adapter.backup.substituirTudo(c)
    await db.put("registros_aderencia", { ...c.registros[0], campo_futuro: "x" } as unknown as RegistroDeAderencia)
    const lido = await adapter.backup.lerTudo(ID_USUARIO_LOCAL)
    expect((lido.registros[0] as { campo_futuro: string }).campo_futuro).toBe("x")
  })

  it("substituirTudo troca tudo: o que não está no conteúdo novo some", async () => {
    const { adapter } = await abrir()
    await adapter.backup.substituirTudo(conteudo("Antigo", "plano-velho", ["2026-10-01", "2026-10-02", "2026-10-03"]))
    const novo = conteudo("Atleta", "plano-novo", ["2026-12-05"])
    await adapter.backup.substituirTudo(novo)

    expect(await adapter.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...novo })
    expect(await adapter.planos.buscar("plano-velho" as PlanoId)).toBeNull()
    expect((await adapter.planos.buscarAtivo(ID_USUARIO_LOCAL))?.id).toBe("plano-novo")
    expect(await adapter.registros.listarPorPeriodo(ID_USUARIO_LOCAL, d("2026-01-01"), d("2026-12-31"))).toHaveLength(1)
    expect((await adapter.usuarios.buscar(ID_USUARIO_LOCAL))?.nome).toBe("Atleta")
  })

  it("falha no meio da gravação deixa os dados atuais intactos (tudo ou nada)", async () => {
    const { adapter } = await abrir()
    const atual = conteudo("Atual", "plano-atual", ["2026-11-10", "2026-11-11"])
    await adapter.backup.substituirTudo(atual)

    // Um registro sem `id` (a chave): o put lança na hora, depois dos clear().
    const quebrado = conteudo("Novo", "plano-novo", ["2026-12-01", "2026-12-02"])
    const comFalha = { ...quebrado, registros: [quebrado.registros[0], { ...quebrado.registros[1], id: undefined } as unknown as RegistroDeAderencia] }
    await expect(adapter.backup.substituirTudo(comFalha)).rejects.toThrow()
    expect(await adapter.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...atual })

    // Falha assíncrona (chave de índice inválida no último peso): também nada muda.
    const comFalhaNoFim = { ...quebrado, pesos: [quebrado.pesos[0], { ...quebrado.pesos[1], id: {} } as unknown as typeof quebrado.pesos[number]] }
    await expect(adapter.backup.substituirTudo(comFalhaNoFim)).rejects.toThrow()
    expect(await adapter.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...atual })
  })

  it("a store de exercícios (estática) não é tocada", async () => {
    const { db, adapter } = await abrir()
    const antes = await db.count("exercicios")
    expect(antes).toBe(BANCO_EXERCICIOS.length)
    await adapter.backup.substituirTudo(conteudo("Atleta", "plano-a", ["2026-12-01"]))
    expect(await db.count("exercicios")).toBe(antes)
  })

  it("só lê o Usuário pedido", async () => {
    const { db, adapter } = await abrir()
    await adapter.backup.substituirTudo(conteudo("Atleta", "plano-a", ["2026-12-01"]))
    const outro = { ...(await adapter.usuarios.buscar(ID_USUARIO_LOCAL)), id: "outro" } as Usuario
    await db.put("usuarios", outro)
    expect((await adapter.backup.lerTudo("outro" as Usuario["id"])).registros).toEqual([])
  })
})

// Item 3 da revisão: o que um banco de verdade pode ter e se volta inteiro.
// Banco criado na v2 (como o app antigo gravava), aberto na v3 pelo openDb
// atual, exportado, lido como arquivo e gravado num banco novo.
describe("ida e volta de um banco antigo (exportar → arquivo → importar)", () => {
  async function bancoV2ComLegados(registrosExtras: RegistroDeAderencia[] = []) {
    const nome = `test-backup-v2-${++contador}`
    const { usuario, plano } = construirUsuarioEPlano(
      { nome: "Atleta", peso_kg: 80, altura_cm: 178, idade: 28, sexo: "M", fator_atividade: "MuitoAtivo", objetivo: "Cutting" },
      { gerarId: () => "plano-1", agora: () => new Date("2026-06-01T12:00:00.000Z") },
    )
    // Legados (ADR-0024): tem_jj true no Plano, jj_realizado true no Registro.
    // Opcionais ausentes: Usuário sem rotina_treino (a v2 não tinha).
    // Campo que nenhuma versão conhece: preservado no arquivo.
    const planoAntigo = { ...plano, sessoes_treino: plano.sessoes_treino.map((s) => ({ ...s, tem_jj: s.dia_da_semana === "Segunda" })) }
    const registro = {
      id: "reg-1", usuario_id: usuario.id, plano_id: plano.id, data: "2026-06-20", editado_em: "2026-06-21T10:00:00.000Z",
      registros_refeicao: [], agua_consumida_ml: null, treino_realizado: null, jj_realizado: true, checklist: {}, registros_exercicio: [],
      campo_antigo: "x",
    }
    const peso = { id: "peso-1", usuario_id: usuario.id, data: "2026-06-20", peso_kg: 80.4, criado_em: "2026-06-20T08:00:00.000Z", editado_em: null }
    const antigo = await openDB(nome, 2, {
      upgrade(db) {
        db.createObjectStore("usuarios", { keyPath: "id" })
        const planos = db.createObjectStore("planos", { keyPath: "id" })
        planos.createIndex("por_usuario", "usuario_id", { unique: false })
        planos.createIndex("por_usuario_e_status", ["usuario_id", "vigencia.status"], { unique: false })
        db.createObjectStore("exercicios", { keyPath: "id" })
        const registros = db.createObjectStore("registros_aderencia", { keyPath: "id" })
        registros.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
        registros.createIndex("por_plano_e_data", ["plano_id", "data"], { unique: false })
        const pesos = db.createObjectStore("registros_peso", { keyPath: "id" })
        pesos.createIndex("por_usuario_e_data", ["usuario_id", "data"], { unique: false })
      },
    })
    await antigo.put("usuarios", usuario)
    await antigo.put("planos", planoAntigo)
    for (const r of [registro, ...registrosExtras]) await antigo.put("registros_aderencia", r)
    await antigo.put("registros_peso", peso)
    antigo.close()
    return createIdbAdapter(await openDb(nome))
  }

  async function exportarEImportar(origem: ReturnType<typeof createIdbAdapter>) {
    const crus = await origem.backup.lerTudo(ID_USUARIO_LOCAL)
    const { arquivo, problema } = montarArquivo(crus, { versaoApp: "1.0.0", exportadoEm: new Date(), dbVersion: 3 })
    const lido = lerBackup(serializarArquivo(arquivo))
    return { crus, problema, lido }
  }

  it("legados, opcionais ausentes e campo desconhecido: o arquivo restaura igual", async () => {
    const origem = await bancoV2ComLegados()
    const { crus, problema, lido } = await exportarEImportar(origem)
    expect(problema).toBeNull()
    expect(lido.ok).toBe(true)
    if (!lido.ok) return
    const destino = (await abrir()).adapter
    await destino.backup.substituirTudo(lido.backup.conteudo)
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual(crus)
    const reg = (await destino.backup.lerTudo(ID_USUARIO_LOCAL)).registros[0] as Record<string, unknown>
    expect(reg).toMatchObject({ jj_realizado: true, campo_antigo: "x" })
  })

  // Duas abas (ou o PWA e uma aba) abertas em Hoje num dia sem Registro: cada
  // uma cria o seu com crypto.randomUUID() e grava. O índice por data não é
  // único, então o banco fica com dois Registros na mesma data. O backup
  // preserva o estado do banco, inclusive os dois (ADR-0026).
  it("dois Registros na mesma data (duas abas): o arquivo restaura igual", async () => {
    const duplicado = {
      id: "reg-2", usuario_id: "usuario-local", plano_id: "plano-1", data: "2026-06-20", editado_em: null,
      registros_refeicao: [], agua_consumida_ml: 250, treino_realizado: null, jj_realizado: null, checklist: {}, registros_exercicio: [],
    } as unknown as RegistroDeAderencia
    const origem = await bancoV2ComLegados([duplicado])
    const { crus, problema, lido } = await exportarEImportar(origem)
    expect(problema).toBeNull()
    expect(lido.ok).toBe(true)
    if (!lido.ok) return
    const destino = (await abrir()).adapter
    await destino.backup.substituirTudo(lido.backup.conteudo)
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual(crus)
    const doDia = await destino.registros.listarPorPeriodo(ID_USUARIO_LOCAL, d("2026-06-20"), d("2026-06-20"))
    expect(doDia.map((r) => [r.id, r.agua_consumida_ml])).toEqual([["reg-1", null], ["reg-2", 250]])
  })
})

describe("Rotina informada no backup (ADR-0032)", () => {
  const DESEJADA: RotinaDesejada = {
    dias_treino: ["Segunda", "Quarta"], refeicoes_por_dia: 5, acordar: "07:00", dormir: "23:00",
    restricoes: ["lactose"], suplementos: { whey: false, creatina: true },
    treino: { tempo_min: 45, experiencia: "iniciante", local: "casa-halteres" },
  }

  function comRotina(): ConteudoParaGravar {
    const c = conteudo("Atleta", "plano-a", ["2026-12-01"])
    return {
      ...c,
      usuario: { ...c.usuario, rotina_informada: DESEJADA },
      planos: [{ ...c.planos[0], rotina_informada: { ...DESEJADA, horario_treino: { Segunda: "18:30" } } }],
    }
  }

  // Um objeto qualquer como arquivo do formato 1, o de hoje.
  const arquivoDe = (dados: ConteudoParaGravar) =>
    serializarArquivo(montarArquivo(dados, { versaoApp: "1.0.0", exportadoEm: new Date(), dbVersion: 3 }).arquivo)

  async function importar(texto: string) {
    const { adapter } = await abrir()
    const lido = lerBackup(texto)
    if (!lido.ok) throw new Error(lido.erro.detalhe)
    await adapter.backup.substituirTudo(lido.backup.conteudo)
    return adapter
  }

  it("backup novo: exportado do banco, volta idêntico, no formato 1", async () => {
    const { adapter } = await abrir()
    await adapter.backup.substituirTudo(comRotina())
    const entregar = vi.fn<(texto: string, nome: string) => Promise<Entrega>>(async () => "baixado")
    expect(await exportarBackup(adapter.backup, entregar)).toMatchObject({ tom: "ok" })
    const texto = entregar.mock.calls[0][0]
    expect(JSON.parse(texto)).toMatchObject({ versao_formato: 1, db_version: 3 })

    const destino = await importar(texto)
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...comRotina() })
    expect((await destino.usuarios.buscar(ID_USUARIO_LOCAL))?.rotina_informada).toEqual(DESEJADA)
    expect((await destino.planos.buscarAtivo(ID_USUARIO_LOCAL))?.rotina_informada).toEqual(comRotina().planos[0].rotina_informada)
  })

  it("backup antigo, sem os campos: importa e nada é acrescentado", async () => {
    const antigo = conteudo("Atleta", "plano-a", ["2026-12-01"])
    const destino = await importar(arquivoDe(antigo))
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...antigo })
    expect(arquivoDe(antigo)).not.toContain("rotina_informada")
  })

  it("backup antigo por cima de uma rotina: substitui tudo, e a rotina sai", async () => {
    const { adapter } = await abrir()
    await adapter.backup.substituirTudo(comRotina())
    const lido = lerBackup(arquivoDe(conteudo("Atleta", "plano-b", ["2026-12-01"])))
    if (!lido.ok) throw new Error(lido.erro.detalhe)
    await adapter.backup.substituirTudo(lido.backup.conteudo)
    expect(await adapter.usuarios.buscar(ID_USUARIO_LOCAL)).not.toHaveProperty("rotina_informada")
  })

  it("campo desconhecido dentro da rotina, no Usuário e no Plano: importa e preserva", async () => {
    const c = comRotina()
    const futuro = {
      ...c,
      usuario: { ...c.usuario, rotina_informada: { ...DESEJADA, campo_futuro: "x" } },
      planos: [{ ...c.planos[0], rotina_informada: { ...c.planos[0].rotina_informada, campo_futuro: "y" } }],
    } as unknown as ConteudoParaGravar
    const destino = await importar(arquivoDe(futuro))
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual({ ...futuro })
    // O app lê o que conhece.
    expect((await destino.usuarios.buscar(ID_USUARIO_LOCAL))?.rotina_informada).toEqual(DESEJADA)
  })

  it.each<[string, Record<string, unknown>]>([
    ["restrição desconhecida", { restricoes: ["soja"] }],
    ["tempo desconhecido", { treino: { tempo_min: 50, experiencia: "iniciante", local: "academia" } }],
    ["horário impossível", { acordar: "25:00" }],
  ])("valor inválido (%s), no Usuário ou no Plano: recusa com a mensagem de danificado", (_, troca) => {
    const c = comRotina()
    const ruim = { ...DESEJADA, ...troca }
    const noUsuario = { ...c, usuario: { ...c.usuario, rotina_informada: ruim } } as unknown as ConteudoParaGravar
    const noPlano = { ...c, planos: [{ ...c.planos[0], rotina_informada: ruim }] } as unknown as ConteudoParaGravar
    for (const dados of [noUsuario, noPlano]) {
      expect(lerBackup(arquivoDe(dados))).toMatchObject({
        ok: false, erro: { tipo: "danificado", mensagem: "O backup está danificado ou incompleto." },
      })
    }
  })
})

describe("exportar um banco com problema (ADR-0026)", () => {
  function entregaEspia() {
    return vi.fn<(texto: string, nome: string) => Promise<Entrega>>(async () => "baixado")
  }

  it("banco são: entrega o arquivo (controle)", async () => {
    const { adapter } = await abrir()
    await adapter.backup.substituirTudo(conteudo("Atleta", "plano-a", ["2026-12-01"]))
    const entregar = entregaEspia()
    expect(await exportarBackup(adapter.backup, entregar)).toMatchObject({ tom: "ok" })
    expect(entregar).toHaveBeenCalledOnce()
    expect(lerBackup(entregar.mock.calls[0][0]).ok).toBe(true)
  })

  it("banco corrompido (o app não consegue ler): avisa e não entrega o arquivo", async () => {
    const { db, adapter } = await abrir()
    const c = conteudo("Atleta", "plano-a", ["2026-12-01", "2026-12-02"])
    await adapter.backup.substituirTudo(c)
    await db.put("registros_aderencia", { ...c.registros[0], registros_refeicao: "?" } as unknown as RegistroDeAderencia)
    // O próprio app falha ao ler esse dia.
    await expect(adapter.registros.buscarPorData(ID_USUARIO_LOCAL, d("2026-12-01"))).rejects.toThrow()

    const entregar = entregaEspia()
    expect(await exportarBackup(adapter.backup, entregar)).toEqual({
      tom: "erro", texto: "Backup não gerado: há dados danificados neste aparelho, que o app não consegue ler. Nada foi alterado nos seus dados.",
    })
    expect(entregar).not.toHaveBeenCalled()
  })

  it("a leitura do banco falha: avisa e não entrega o arquivo", async () => {
    const { db, adapter } = await abrir()
    db.close()
    const entregar = entregaEspia()
    expect(await exportarBackup(adapter.backup, entregar)).toMatchObject({ tom: "erro" })
    expect(entregar).not.toHaveBeenCalled()
  })

  it("Registro de um Plano que não existe: entrega com aviso, e o arquivo restaura igual", async () => {
    const { db, adapter } = await abrir()
    const c = conteudo("Atleta", "plano-a", ["2026-12-01", "2026-12-02"])
    await adapter.backup.substituirTudo(c)
    await db.put("registros_aderencia", { ...c.registros[0], plano_id: "sumiu" as PlanoId })
    const crus = await adapter.backup.lerTudo(ID_USUARIO_LOCAL)

    const entregar = entregaEspia()
    const mensagem = await exportarBackup(adapter.backup, entregar)
    expect(mensagem?.tom).toBe("aviso")
    expect(mensagem?.texto).toMatch(/^Backup salvo: .+\.json\. 1 registro sem plano correspondente; será importado\.$/)

    const lido = lerBackup(entregar.mock.calls[0][0])
    expect(lido.ok).toBe(true)
    if (!lido.ok) return
    const destino = (await abrir()).adapter
    await destino.backup.substituirTudo(lido.backup.conteudo)
    expect(await destino.backup.lerTudo(ID_USUARIO_LOCAL)).toEqual(crus)
  })

  it("dados legíveis que a importação recusaria (dois planos ativos): avisa e não entrega", async () => {
    const { db, adapter } = await abrir()
    const c = conteudo("Atleta", "plano-a", ["2026-12-01"])
    await adapter.backup.substituirTudo(c)
    await db.put("planos", { ...c.planos[0], id: "plano-b" as PlanoId })
    const entregar = entregaEspia()
    expect(await exportarBackup(adapter.backup, entregar)).toEqual({
      tom: "erro", texto: "Backup não gerado: há dados inconsistentes neste aparelho. Nada foi alterado nos seus dados.",
    })
    expect(entregar).not.toHaveBeenCalled()
  })
})
