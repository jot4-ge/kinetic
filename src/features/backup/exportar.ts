// Exportar (ADR-0026), sem React: lê os objetos crus do Usuário, monta o
// arquivo, confere e entrega. A entrega é um parâmetro para os testes de
// unidade confirmarem quando o arquivo NÃO sai.

import { DB_VERSION, type BackupRepositorio } from "@/persistencia"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { formatarISODate } from "@/utils/data"
import { VERSAO_APP } from "@/utils/versao"
import { descreverSemPlano, montarArquivo, nomeDoArquivo, resumirDados, serializarArquivo } from "./backup-core"
import { entregarArquivo, type Entrega } from "./entregar"

export interface Mensagem {
  readonly tom: "ok" | "erro" | "aviso"
  readonly texto: string
}

/** Devolve a mensagem para a tela; null quando a pessoa cancelou a entrega. */
export async function exportarBackup(
  backup: Pick<BackupRepositorio, "lerTudo">,
  entregar: (texto: string, nome: string) => Promise<Entrega> = entregarArquivo,
): Promise<Mensagem | null> {
  try {
    const dados = await backup.lerTudo(ID_USUARIO_LOCAL)
    const agora = new Date()
    const { arquivo, problema } = montarArquivo(dados, { versaoApp: VERSAO_APP, exportadoEm: agora, dbVersion: DB_VERSION })
    // O que o app exporta, o app importa: se a importação recusaria o arquivo,
    // avisa e não entrega (ele pareceria um backup bom). "danificado" é um
    // objeto fora do schema, que o próprio app não consegue ler.
    if (problema) {
      const motivo = problema.tipo === "danificado"
        ? "há dados danificados neste aparelho, que o app não consegue ler."
        : "há dados inconsistentes neste aparelho."
      return { tom: "erro", texto: `Backup não gerado: ${motivo} Nada foi alterado nos seus dados.` }
    }
    const nome = nomeDoArquivo(formatarISODate(agora))
    const entrega = await entregar(serializarArquivo(arquivo), nome)
    if (entrega === "cancelado") return null
    const feito = entrega === "compartilhado" ? `Backup pronto: ${nome}.` : `Backup salvo: ${nome}.`
    const aviso = descreverSemPlano(resumirDados(dados))
    return aviso ? { tom: "aviso", texto: `${feito} ${aviso}` } : { tom: "ok", texto: feito }
  } catch {
    return { tom: "erro", texto: "Não foi possível gerar o backup. Tente de novo." }
  }
}
