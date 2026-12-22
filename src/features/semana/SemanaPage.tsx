// Tela Semana (/semana) — resolução de contexto e gravação. Carrega o Usuário
// (Rotina de treino), os Planos, os Registros e as Atividades livres da semana
// (e dos Próximos dias, que podem cair na semana seguinte) e o Banco de
// Exercícios. A tela em si é SemanaTela; a lógica, semana-core (puro).
//
// Grava só o que é desta tela: Atividades livres (ADR-0023) e a Rotina de
// treino no Usuário (ADR-0021). O Registro de Aderência não é editado aqui
// (decisão D11 da fase 4): a lista do dia leva à Hoje ou a /dia/:data.

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { formatarISODate } from "@/utils/data"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { somarDias } from "@/features/calendario/calendario-core"
import { diasDaSemana } from "@/features/hoje/painel-core"
import type {
  AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, RegistroDeAderencia, RotinaDeTreino, Usuario,
} from "@/types"
import { DIAS_PROXIMOS } from "./semana-core"
import { gravarRotina } from "./gravar-rotina"
import { SemanaTela } from "./SemanaTela"

interface EstadoCarregado {
  hoje: ISODate
  usuario: Usuario
  planos: Plano[]
  registros: RegistroDeAderencia[]
  atividades: AtividadeLivre[]
  exercicios: Map<string, Exercicio>
}

export function SemanaPage() {
  const persistencia = usePersistencia()
  const [estado, setEstado] = useState<EstadoCarregado | null>(null)
  const [semPlano, setSemPlano] = useState(false)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const hoje = formatarISODate(new Date())
      const dias = diasDaSemana(hoje)
      const ultimoProximo = somarDias(hoje, DIAS_PROXIMOS)
      const ate = ultimoProximo > dias[6] ? ultimoProximo : dias[6]
      const [usuario, planos, registros, atividades, exercicios] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.registros.listarPorPeriodo(ID_USUARIO_LOCAL, dias[0], dias[6]),
        persistencia.atividades.listarPorPeriodo(ID_USUARIO_LOCAL, dias[0], ate),
        persistencia.exercicios.listarTodos(),
      ])
      if (!ativo) return
      if (!usuario || planos.length === 0) {
        setSemPlano(true)
        return
      }
      setEstado({
        hoje,
        usuario,
        planos,
        registros,
        atividades,
        exercicios: new Map(exercicios.map((e) => [e.id as string, e])),
      })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  const salvarAtividade = useCallback(
    async (atividade: AtividadeLivre) => {
      await persistencia.atividades.salvar(atividade)
      setEstado((e) => e && { ...e, atividades: [...e.atividades.filter((a) => a.id !== atividade.id), atividade] })
    },
    [persistencia],
  )

  const removerAtividade = useCallback(
    async (id: AtividadeLivreId) => {
      await persistencia.atividades.remover(id)
      setEstado((e) => e && { ...e, atividades: e.atividades.filter((a) => a.id !== id) })
    },
    [persistencia],
  )

  const salvarRotina = useCallback(
    async (rotina: RotinaDeTreino) => {
      if (!estado) return
      const usuario = await gravarRotina(persistencia.usuarios, estado.usuario, rotina)
      setEstado((e) => e && { ...e, usuario })
    },
    [persistencia, estado],
  )

  if (semPlano) return <Navigate to="/onboarding" replace />
  if (!estado) return null

  return (
    <SemanaTela
      hoje={estado.hoje}
      usuario={estado.usuario}
      planos={estado.planos}
      registros={estado.registros}
      atividades={estado.atividades}
      exercicios={estado.exercicios}
      onSalvarAtividade={salvarAtividade}
      onRemoverAtividade={removerAtividade}
      onSalvarRotina={salvarRotina}
    />
  )
}
