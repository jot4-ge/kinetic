// O MemoryRouter não mexe no histórico do navegador, então page.goBack() não serve:
// window.__voltar() é o voltar do aparelho.

import { useEffect } from "react"
import { useNavigate } from "react-router-dom"

export function VoltarDoAparelho() {
  const navigate = useNavigate()
  useEffect(() => {
    ;(window as unknown as { __voltar: () => void }).__voltar = () => void navigate(-1)
  }, [navigate])
  return null
}
