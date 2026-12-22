import { cx } from "../cx"
import "./DiasSemana.css"

// Os sete dias da semana em chips (fase 6a, Perfil: Rotina de treino). Dias
// destacados (dias de treino) ganham o azul egeu E texto para o leitor de tela
// — nunca só a cor. Com onSelect, os destacados viram botões (cada um abre o
// que a tela quiser, ex.: o horário daquele dia); os outros são só leitura.

export interface DiaSemanaChip {
  id: string
  /** Letra exibida (D, S, T…). */
  letra: string
  /** Nome completo, dito ao leitor de tela. */
  nome: string
  destacado?: boolean
}

export interface DiasSemanaProps {
  rotulo: string
  dias: readonly DiaSemanaChip[]
  /** Texto do destaque para o leitor de tela (ex.: "dia de treino"). */
  rotuloDestaque?: string
  /** Ação ao tocar num dia destacado (ex.: "editar horário"). */
  rotuloAcao?: string
  onSelect?: (id: string) => void
  className?: string
}

export function DiasSemana({
  rotulo,
  dias,
  rotuloDestaque = "destacado",
  rotuloAcao,
  onSelect,
  className,
}: DiasSemanaProps) {
  return (
    <ul className={cx("k-dias", className)} aria-label={rotulo}>
      {dias.map((dia) => {
        const descricao = dia.destacado ? `${dia.nome}, ${rotuloDestaque}` : dia.nome
        const classe = cx("k-dias__dia", dia.destacado && "is-destacado")
        return (
          <li key={dia.id} className="k-dias__item">
            {dia.destacado && onSelect ? (
              <button
                type="button"
                className={classe}
                aria-label={rotuloAcao ? `${descricao}: ${rotuloAcao}` : descricao}
                onClick={() => onSelect(dia.id)}
              >
                <span aria-hidden="true">{dia.letra}</span>
              </button>
            ) : (
              <span className={classe}>
                <span aria-hidden="true">{dia.letra}</span>
                <span className="visualmente-oculto">{descricao}</span>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
