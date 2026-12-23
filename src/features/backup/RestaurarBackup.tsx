// "Restaurar de um backup" no onboarding (ADR-0026): o caminho do aparelho novo
// (ou do app reinstalado), sem precisar gerar um Plano antes. Depois de gravar,
// volta à raiz, que leva a /hoje quando o backup traz um Plano Ativo.

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { ImportarBackup } from "./ImportarBackup"
import type { Mensagem } from "./useExportarBackup"

export function RestaurarBackup() {
  const navigate = useNavigate()
  const [mensagem, setMensagem] = useState<Mensagem | null>(null)

  return (
    <section className="restaurar-backup" aria-labelledby="restaurar-backup-titulo">
      <h2 id="restaurar-backup-titulo" className="restaurar-backup__titulo">
        Já usou o Kinetic em outro aparelho?
      </h2>
      <p className="restaurar-backup__texto">Traga seus planos e registros de um arquivo de backup.</p>
      <ImportarBackup
        rotulo="Restaurar de um backup"
        variante="secundario"
        onMensagem={setMensagem}
        onImportado={() => navigate("/", { replace: true })}
      />
      <div aria-live="polite">
        {mensagem ? (
          <p className={`restaurar-backup__resultado is-${mensagem.tom}`} role={mensagem.tom === "erro" ? "alert" : undefined}>
            {mensagem.texto}
          </p>
        ) : null}
      </div>
    </section>
  )
}
