// Página de um dia qualquer (/dia/:data) — irmã de HojePage. Diferem só na
// resolução de contexto: aqui o Plano é o VIGENTE na data (não o Ativo de hoje),
// resolvido por vigência (ADR-0002/0003/0015). A tela é DiaTela (identidade v2,
// fase 4), que compõe os mesmos blocos da Hoje.
//
// Guardas de rota (ADR-0015):
//   - data malformada        → /hoje
//   - data == hoje           → /hoje (hoje tem uma URL canônica, pelo caminho rápido)
//   - data futura            → /semana (não se registra o que não aconteceu)
//   - data < primeiro Plano  → estado vazio: nada a registrar, sem edição
//
// Resolução do Plano da data:
//   - dia COM Registro  → o plano_id imutável do próprio Registro é a autoridade
//                         (mesmo que esse Plano esteja hoje arquivado).
//   - dia SEM Registro  → planoVigenteEm(todos os Planos, data).

import { useCallback, useEffect, useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { Cartao, Hero, Icone } from "@/ui"
import { planoVigenteEm } from "@/dominio/vigencia"
import { formatarISODate } from "@/utils/data"
import { parseDataISO, ehDataFutura } from "@/features/calendario/calendario-core"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import type { AtividadeLivre, AtividadeLivreId, Exercicio, ISODate, Plano, RegistroDeAderencia } from "@/types"
import { useVoltar } from "@/features/shell/useVoltar"
import { formatarEyebrow } from "./painel-core"
import { DiaTela } from "./DiaTela"

interface EstadoCarregado {
  /** A data a que este estado pertence (troca de rota não mostra o dia anterior). */
  data: ISODate
  plano: Plano | null
  registro: RegistroDeAderencia | null
  exercicios: Map<string, Exercicio>
  atividades: AtividadeLivre[]
}

// Dia anterior ao primeiro Plano (ou Plano do Registro sumido): não há regras a
// aplicar, então não há o que registrar. Mostra-se com clareza, sem editor.
function SemPlanoNaData({ data }: { data: ISODate }) {
  const voltar = useVoltar()
  return (
    <div className="hoje-tela dia-tela">
      <div className="dia-tela__topo">
        <Hero
          estado="descanso"
          eyebrow={formatarEyebrow(data)}
          titulo="Nada a registrar"
          acao={
            <Link to={voltar.para} className="hoje-tela__avatar" aria-label={voltar.rotulo}>
              <Icone nome="voltar" tamanho={22} />
            </Link>
          }
        />
      </div>
      <div className="hoje-tela__grade">
        <Cartao como="section">
          <p className="ui-corpo-ui hoje-tela__sem-margem">Este dia é anterior ao seu primeiro Plano.</p>
        </Cartao>
      </div>
    </div>
  )
}

export function DiaPage() {
  const { data: param } = useParams<{ data: string }>()
  const persistencia = usePersistencia()

  const hoje = formatarISODate(new Date())
  const dataValida = param ? parseDataISO(param) : null

  // Redirecionamentos síncronos (guardas de rota). Calculados a cada render;
  // hooks abaixo permanecem incondicionais.
  let destino: string | null = null
  if (!dataValida) destino = "/hoje"
  else if (dataValida === hoje) destino = "/hoje"
  else if (ehDataFutura(dataValida, hoje)) destino = "/semana"

  const [estado, setEstado] = useState<EstadoCarregado | null>(null)

  useEffect(() => {
    if (destino || !dataValida) return
    const data = dataValida
    let ativo = true
    async function carregar() {
      const [existente, exercicios, atividades] = await Promise.all([
        persistencia.registros.buscarPorData(ID_USUARIO_LOCAL, data),
        persistencia.exercicios.listarTodos(),
        persistencia.atividades.listarPorPeriodo(ID_USUARIO_LOCAL, data, data),
      ])
      if (!ativo) return

      let plano: Plano | null
      if (existente) {
        // O Registro carrega seu Plano imutável — a autoridade da data (ADR-0003).
        plano = await persistencia.planos.buscar(existente.plano_id)
      } else {
        const todos = await persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL)
        plano = planoVigenteEm(todos, data)
      }
      if (!ativo) return

      setEstado({
        data,
        plano,
        registro: existente,
        exercicios: new Map(exercicios.map((e) => [e.id as string, e])),
        atividades,
      })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia, dataValida, destino])

  // Editar pode mudar o dia da atividade: ela sai daqui se mudar de data.
  const salvarAtividade = useCallback(
    async (atividade: AtividadeLivre) => {
      await persistencia.atividades.salvar(atividade)
      setEstado((e) => e && {
        ...e,
        atividades: [
          ...e.atividades.filter((a) => a.id !== atividade.id),
          ...(atividade.data === dataValida ? [atividade] : []),
        ],
      })
    },
    [persistencia, dataValida],
  )

  const removerAtividade = useCallback(
    async (id: AtividadeLivreId) => {
      await persistencia.atividades.remover(id)
      setEstado((e) => e && { ...e, atividades: e.atividades.filter((a) => a.id !== id) })
    },
    [persistencia],
  )

  if (destino) return <Navigate to={destino} replace />
  if (!estado || estado.data !== dataValida) return null
  if (!estado.plano) return <SemPlanoNaData data={dataValida!} />

  return (
    <DiaTela
      key={dataValida!}
      data={dataValida!}
      plano={estado.plano}
      registroExistente={estado.registro}
      exercicios={estado.exercicios}
      atividades={estado.atividades}
      onSalvarAtividade={salvarAtividade}
      onRemoverAtividade={removerAtividade}
    />
  )
}
