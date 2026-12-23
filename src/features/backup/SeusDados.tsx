// Cartão "Seus dados" do Perfil (ADR-0026): exportar e importar o backup.
// Uma região aria-live só para o cartão anuncia o resultado; erros, com
// role="alert". A frase "Seus dados ficam só neste aparelho." segue no rodapé.

import { useState } from "react"
import { Botao, Cartao, Frontao } from "@/ui"
import { ImportarBackup } from "./ImportarBackup"
import { useExportarBackup, type Mensagem } from "./useExportarBackup"

export function SeusDados({ onImportado }: { onImportado: () => void }) {
  const { exportando, exportar } = useExportarBackup()
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)

  return (
    <Cartao como="section" className="seus-dados">
      <Frontao nivel="secao" como="h2">
        <span id="seus-dados-titulo">Seus dados</span>
      </Frontao>
      <p className="seus-dados__texto">
        O backup é um arquivo com seus planos, registros, pesos e atividades. Tem dados pessoais: guarde em lugar seguro.
      </p>
      <div className="seus-dados__acoes">
        <Botao
          variante="secundario"
          disabled={exportando}
          aria-busy={exportando || undefined}
          onClick={async () => {
            setMensagem(null)
            setMensagem(await exportar())
          }}
        >
          Exportar backup
        </Botao>
        <ImportarBackup rotulo="Importar backup" onMensagem={setMensagem} onImportado={onImportado} />
      </div>
      <div className="seus-dados__mensagem" aria-live="polite">
        {mensagem ? (
          <p className={`seus-dados__resultado is-${mensagem.tom}`} role={mensagem.tom === "erro" ? "alert" : undefined}>
            {mensagem.texto}
          </p>
        ) : null}
      </div>
    </Cartao>
  )
}
