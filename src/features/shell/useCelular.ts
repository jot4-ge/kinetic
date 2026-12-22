// Celular ou PC, pelo mesmo corte do CSS (767px). Usado pelas telas do
// segundo nível (Diário, Eras, Calendário v2) para o Hero compacto fixo no
// celular e o Hero cheio com trilha no PC (ADR-0025).

import { useEffect, useState } from "react"

const CELULAR = "(max-width: 767px)"

export function useCelular(): boolean {
  const [celular, setCelular] = useState(() => window.matchMedia(CELULAR).matches)
  useEffect(() => {
    const mq = window.matchMedia(CELULAR)
    const mudar = () => setCelular(mq.matches)
    mq.addEventListener("change", mudar)
    return () => mq.removeEventListener("change", mudar)
  }, [])
  return celular
}
