// Entrada da página de visualização de src/ui. Abrir com `npm run dev` em
// /e2e/harness/ui.html — ?tema=light|dark força o tema; sem ele, segue o
// sistema.

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@/styles/theme.css"
import "@/ui/tokens.css"
import "@/ui/tipografia.css"
import "./galeria.css"
import { Galeria } from "./Galeria"

const tema = new URLSearchParams(location.search).get("tema")
if (tema === "light" || tema === "dark") document.documentElement.dataset.theme = tema

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Galeria />
  </StrictMode>,
)

document.documentElement.dataset.harnessPronto = "sim"
