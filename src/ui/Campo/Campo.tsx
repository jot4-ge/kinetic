import { useId, type InputHTMLAttributes } from "react"
import { cx } from "../cx"
import "./Campo.css"

export interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string
  erro?: string
  dica?: string
}

export function Campo({ rotulo, erro, dica, id, className, ...props }: CampoProps) {
  const idGerado = useId()
  const idCampo = id ?? idGerado
  const mensagem = erro || dica
  return (
    <div className={cx("k-campo", !!erro && "k-campo--erro", className)}>
      <label className="k-campo__rotulo" htmlFor={idCampo}>
        {rotulo}
      </label>
      <input
        id={idCampo}
        className="k-campo__input"
        aria-invalid={erro ? true : undefined}
        aria-describedby={mensagem ? `${idCampo}-msg` : undefined}
        {...props}
      />
      {mensagem ? (
        <span id={`${idCampo}-msg`} className={erro ? "k-campo__erro" : "k-campo__dica"}>
          {mensagem}
        </span>
      ) : null}
    </div>
  )
}
