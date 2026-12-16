// Painel "Horário do treino" (ADR-0021, fase 4): horário e duração do treino
// de um dia da semana, valendo para todas as semanas daquele dia. Os dias vêm
// do Plano; aqui só se define a que horas e por quanto tempo.

import { useState } from "react"
import { Botao, Campo, Painel } from "@/ui"
import type { DiaDaSemana, RotinaDeTreino } from "@/types"
import { lerDuracao, validarHorario } from "./atividade-livre-core"
import { definirTreinoNaRotina, treinoNaRotina } from "./rotina-core"

const NOME_PLURAL: Record<DiaDaSemana, string> = {
  Domingo: "os domingos",
  Segunda: "as segundas-feiras",
  Terca: "as terças-feiras",
  Quarta: "as quartas-feiras",
  Quinta: "as quintas-feiras",
  Sexta: "as sextas-feiras",
  Sabado: "os sábados",
}

export interface PainelHorarioTreinoProps {
  /** Dia da semana em edição; null = fechado. */
  dia: DiaDaSemana | null
  rotina: RotinaDeTreino | undefined
  onFechar: () => void
  onSalvar: (rotina: RotinaDeTreino) => Promise<void>
}

export function PainelHorarioTreino({ dia, rotina, onFechar, onSalvar }: PainelHorarioTreinoProps) {
  return (
    <Painel aberto={dia !== null} onFechar={onFechar} titulo="Horário do treino">
      {dia ? <FormularioHorario key={dia} dia={dia} rotina={rotina} onFechar={onFechar} onSalvar={onSalvar} /> : null}
    </Painel>
  )
}

function FormularioHorario({
  dia,
  rotina,
  onFechar,
  onSalvar,
}: {
  dia: DiaDaSemana
  rotina: RotinaDeTreino | undefined
  onFechar: () => void
  onSalvar: (rotina: RotinaDeTreino) => Promise<void>
}) {
  const atual = treinoNaRotina(rotina, dia)
  const [horario, setHorario] = useState(atual?.horario ?? "")
  const [duracao, setDuracao] = useState(atual ? String(atual.duracao_min) : "")
  const [erros, setErros] = useState<{ horario?: string; duracao?: string }>({})
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [gravando, setGravando] = useState(false)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    const erroHora = validarHorario(horario)
    const lida = lerDuracao(duracao)
    if (erroHora || "erro" in lida) {
      setErros({ horario: erroHora ?? undefined, duracao: "erro" in lida ? lida.erro : undefined })
      return
    }
    setGravando(true)
    try {
      await onSalvar(definirTreinoNaRotina(rotina, { dia_da_semana: dia, horario, duracao_min: lida.minutos }))
      onFechar()
    } catch (erro) {
      console.error("Falha ao salvar o horário do treino:", erro)
      setErroGravar("Não foi possível salvar. Tente de novo.")
    } finally {
      setGravando(false)
    }
  }

  return (
    <form className="painel-atividade" onSubmit={salvar} noValidate>
      <p className="ui-corpo-ui painel-atividade__texto">Vale para todas {NOME_PLURAL[dia]}. Não altera o seu Plano.</p>
      <div className="painel-atividade__campos painel-atividade__campos--dois">
        <Campo rotulo="Hora" type="time" value={horario} onChange={(e) => setHorario(e.target.value)} erro={erros.horario} />
        <Campo
          rotulo="Duração (min)"
          type="number"
          inputMode="numeric"
          min={1}
          max={600}
          value={duracao}
          onChange={(e) => setDuracao(e.target.value)}
          erro={erros.duracao}
        />
      </div>
      {erroGravar ? (
        <p className="painel-atividade__erro" role="alert">
          {erroGravar}
        </p>
      ) : null}
      <Botao type="submit" grande disabled={gravando}>
        Salvar
      </Botao>
    </form>
  )
}
