// Importar (ADR-0026): escolher o arquivo, validar tudo, mostrar o resumo e só
// então — com confirmação explícita — substituir os dados, numa transação só.
//
// Usado no Perfil (cartão "Seus dados") e no onboarding ("Restaurar de um
// backup", o caminho do aparelho novo). Nada sai do aparelho: o arquivo é lido
// no cliente (file.text()).
//
// Foco: o painel (<dialog>) prende o foco e o devolve ao botão que o abriu.
// Ordem no painel: "Baixar backup dos dados atuais" (se houver dados),
// "Cancelar", "Substituir meus dados".

import { useRef, useState } from "react"
import { Botao, Painel } from "@/ui"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import {
  descreverContagens, descreverPeriodo, descreverSemPlano, formatarMomento, lerBackup, resumirDados, verificarTamanho,
  type BackupLido, type ResumoDoBackup,
} from "./backup-core"
import { useExportarBackup, type Mensagem } from "./useExportarBackup"

interface Pendente {
  readonly backup: BackupLido
  readonly resumo: ResumoDoBackup
  /** Os dados de agora (para o aviso); null quando não há nada a substituir. */
  readonly atual: ResumoDoBackup | null
}

export interface ImportarBackupProps {
  /** Texto do botão: "Importar backup" (Perfil) ou "Restaurar de um backup". */
  rotulo: string
  variante?: "secundario" | "fantasma"
  /** Toda mudança de estado que a tela anuncia (região aria-live do dono). */
  onMensagem: (mensagem: Mensagem | null) => void
  /** Depois de gravar: o dono relê os dados ou navega. */
  onImportado: (resumo: ResumoDoBackup) => void
}

export function ImportarBackup({ rotulo, variante = "fantasma", onMensagem, onImportado }: ImportarBackupProps) {
  const persistencia = usePersistencia()
  const entrada = useRef<HTMLInputElement>(null)
  const [lendo, setLendo] = useState(false)
  const [pendente, setPendente] = useState<Pendente | null>(null)
  const [gravando, setGravando] = useState(false)
  const [erroNoPainel, setErroNoPainel] = useState<string | null>(null)
  const { exportando, exportar } = useExportarBackup()

  async function aoEscolher(arquivo: File | undefined) {
    if (!arquivo) return
    onMensagem(null)
    const tamanho = verificarTamanho(arquivo.size)
    if (tamanho) {
      onMensagem({ tom: "erro", texto: tamanho.mensagem })
      return
    }
    setLendo(true)
    try {
      const lido = lerBackup(await arquivo.text())
      if (!lido.ok) {
        onMensagem({ tom: "erro", texto: lido.erro.mensagem })
        return
      }
      const atuais = resumirDados(await persistencia.backup.lerTudo(ID_USUARIO_LOCAL))
      const temDados = atuais.nome !== null || atuais.planos + atuais.registros + atuais.pesos + atuais.atividades > 0
      setErroNoPainel(null)
      setPendente({ backup: lido.backup, resumo: resumirDados(lido.backup.conteudo), atual: temDados ? atuais : null })
    } catch {
      onMensagem({ tom: "erro", texto: "Não foi possível ler o arquivo." })
    } finally {
      setLendo(false)
    }
  }

  async function substituir() {
    if (!pendente) return
    setGravando(true)
    setErroNoPainel(null)
    try {
      await persistencia.backup.substituirTudo(pendente.backup.conteudo)
      const resumo = pendente.resumo
      setPendente(null)
      onMensagem({ tom: "ok", texto: `Dados importados: ${descreverContagens(resumo)}.` })
      onImportado(resumo)
    } catch {
      // A transação foi desfeita: os dados de antes continuam.
      setErroNoPainel("Não foi possível importar. Seus dados atuais não foram alterados.")
    } finally {
      setGravando(false)
    }
  }

  async function baixarAtuais() {
    const m = await exportar()
    if (m) setErroNoPainel(m.tom === "erro" ? m.texto : null)
    if (m && m.tom !== "erro") onMensagem(m)
  }

  const fechar = () => {
    if (gravando) return
    setPendente(null)
    onMensagem(null)
  }

  return (
    <>
      {/* Sem disabled durante a leitura: um botão desabilitado perde o foco, e o
          painel devolve o foco a quem o tinha ao abrir (este botão). */}
      <Botao
        variante={variante}
        onClick={() => {
          if (!lendo) entrada.current?.click()
        }}
        aria-busy={lendo || undefined}
      >
        {rotulo}
      </Botao>
      <input
        ref={entrada}
        type="file"
        accept="application/json,.json"
        className="visualmente-oculto"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const arquivo = e.currentTarget.files?.[0]
          // Limpa a escolha: escolher o mesmo arquivo de novo dispara de novo.
          e.currentTarget.value = ""
          void aoEscolher(arquivo)
        }}
      />

      <Painel aberto={pendente !== null} onFechar={fechar} titulo="Importar backup">
        {pendente ? (
          <div className="backup-painel">
            <dl className="backup-painel__resumo">
              <div>
                <dt>Backup de</dt>
                <dd>
                  {formatarMomento(pendente.backup.exportadoEm)} · Kinetic {pendente.backup.versaoApp}
                </dd>
              </div>
              <div>
                <dt>Usuário</dt>
                <dd>{pendente.resumo.nome}</dd>
              </div>
              <div>
                <dt>Conteúdo</dt>
                <dd>{descreverContagens(pendente.resumo)}</dd>
              </div>
              {descreverPeriodo(pendente.resumo) ? (
                <div>
                  <dt>Período</dt>
                  <dd>{descreverPeriodo(pendente.resumo)}</dd>
                </div>
              ) : null}
              {descreverSemPlano(pendente.resumo) ? (
                <div>
                  <dt>Aviso</dt>
                  <dd>{descreverSemPlano(pendente.resumo)}</dd>
                </div>
              ) : null}
            </dl>

            {pendente.atual ? (
              <p className="backup-painel__aviso">
                <strong>Seus dados atuais serão substituídos</strong> ({descreverContagens(pendente.atual)}). Não dá
                para desfazer.
              </p>
            ) : null}

            {erroNoPainel ? (
              <p className="backup-painel__erro" role="alert">
                {erroNoPainel}
              </p>
            ) : null}

            <div className="backup-painel__acoes">
              {pendente.atual ? (
                <Botao variante="fantasma" onClick={() => void baixarAtuais()} disabled={exportando || gravando} aria-busy={exportando || undefined}>
                  Baixar backup dos dados atuais
                </Botao>
              ) : null}
              <Botao variante="secundario" onClick={fechar} disabled={gravando}>
                Cancelar
              </Botao>
              <Botao onClick={() => void substituir()} disabled={gravando} aria-busy={gravando || undefined}>
                {pendente.atual ? "Substituir meus dados" : "Importar dados"}
              </Botao>
            </div>
          </div>
        ) : null}
      </Painel>
    </>
  )
}
