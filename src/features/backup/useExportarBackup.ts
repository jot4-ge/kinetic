// Exportar (ADR-0026) na tela: o estado "exportando" em volta de
// exportarBackup. Usado pelo cartão "Seus dados".

import { useCallback, useState } from "react"
import { usePersistencia } from "@/providers/persistencia-context"
import { exportarBackup, type Mensagem } from "./exportar"

export type { Mensagem }

export function useExportarBackup(): { exportando: boolean; exportar: () => Promise<Mensagem | null> } {
  const persistencia = usePersistencia()
  const [exportando, setExportando] = useState(false)

  const exportar = useCallback(async (): Promise<Mensagem | null> => {
    setExportando(true)
    try {
      return await exportarBackup(persistencia.backup)
    } finally {
      setExportando(false)
    }
  }, [persistencia])

  return { exportando, exportar }
}
