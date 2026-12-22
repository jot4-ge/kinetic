import type { ReactNode } from "react"
import { cx } from "../cx"
import "./Icone.css"

const ICONES = {
  hoje: <path d="M5 20V10M12 20V4M19 20v-7" />,
  calendario: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  gota: <path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" />,
  halter: <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />,
  lista: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  progresso: <path d="M4 19h16M5 15l5-5 4 3 5-7" />,
  perfil: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  lua: <path d="M20 14a8 8 0 1 1-10-10 6 6 0 0 0 10 10z" />,
  livre: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
    </>
  ),
  adicionar: <path d="M12 5v14M5 12h14" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  voltar: <path d="M15 5l-7 7 7 7" />,
  seta: <path d="M9 5l7 7-7 7" />,
  // Peso (fase 6b): um peso de academia — alça e corpo trapezoidal.
  peso: <><path d="M9.5 8.5a2.5 2.5 0 1 1 5 0" /><path d="M7.5 8.5h9l2 11h-13z" /></>,
} satisfies Record<string, ReactNode>

export type IconeNome = keyof typeof ICONES

export interface IconeProps {
  nome: IconeNome
  tamanho?: number
  /** Sem rótulo o ícone é decorativo. */
  rotulo?: string
  className?: string
}

export function Icone({ nome, tamanho = 20, rotulo, className }: IconeProps) {
  return (
    <svg
      className={cx("k-icone", className)}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={rotulo ? "img" : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
    >
      {ICONES[nome]}
    </svg>
  )
}
