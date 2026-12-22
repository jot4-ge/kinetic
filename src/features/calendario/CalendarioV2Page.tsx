// Calendário v2 (/calendario, /calendario?mes=AAAA-MM) — carga dos dados; a
// tela está em CalendarioV2.tsx (fase 6b, ADR-0025). O Calendário antigo
// (Calendario.tsx, CalendarioPage.tsx, calendario.css) fica sem uso, sem ser
// apagado.
//
// Leituras: Usuario (a Rotina, para o horário do treino de hoje), Planos e o
// banco de exercícios uma vez; os Registros do mês exibido a cada troca de mês
// (uma leitura por período). Só leitura: abrir um dia leva a /dia/:data (hoje,
// a /hoje; ADR-0015), onde se registra.

import { useCallback, useEffect, useState } from "react"
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { formatarISODate } from "@/utils/data"
import type { Exercicio, ISODate, Plano, RegistroDeAderencia, Usuario } from "@/types"
import { mesDe, primeiroDia, ultimoDia, type MesAno } from "./calendario-core"
import { mesDaBusca } from "./calendario-mes-core"
import { CalendarioV2 } from "./CalendarioV2"

interface Base {
  hoje: ISODate
  usuario: Usuario
  planos: readonly Plano[]
  exercicios: ReadonlyMap<string, Exercicio>
}

const chave = (m: MesAno) => `${m.ano}-${String(m.mes).padStart(2, "0")}`

export function CalendarioV2Page() {
  const persistencia = usePersistencia()
  const navigate = useNavigate()
  const { pathname, state } = useLocation()
  const [busca] = useSearchParams()
  const [base, setBase] = useState<Base | null>(null)
  const [semUsuario, setSemUsuario] = useState(false)
  const [registros, setRegistros] = useState<{ chave: string; lista: readonly RegistroDeAderencia[] } | null>(null)

  const hojeDoRelogio = formatarISODate(new Date())
  const mes = mesDaBusca(busca.get("mes")) ?? mesDe(hojeDoRelogio)
  const chaveDoMes = chave(mes)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      const [usuario, planos, exercicios] = await Promise.all([
        persistencia.usuarios.buscar(ID_USUARIO_LOCAL),
        persistencia.planos.listarPorUsuario(ID_USUARIO_LOCAL),
        persistencia.exercicios.listarTodos(),
      ])
      if (!ativo) return
      if (!usuario) {
        setSemUsuario(true)
        return
      }
      setBase({ hoje: formatarISODate(new Date()), usuario, planos, exercicios: new Map(exercicios.map((e) => [e.id, e])) })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  useEffect(() => {
    let ativo = true
    const { ano, mes: m } = mesDaBusca(chaveDoMes)!
    void persistencia.registros
      .listarPorPeriodo(ID_USUARIO_LOCAL, primeiroDia(ano, m), ultimoDia(ano, m))
      .then((lista) => {
        if (ativo) setRegistros({ chave: chaveDoMes, lista })
      })
    return () => {
      ativo = false
    }
  }, [persistencia, chaveDoMes])

  // Trocar de mês troca a busca (?mes=), sem empilhar histórico e mantendo o
  // state (a origem do Voltar).
  const irParaMes = useCallback(
    (novo: MesAno) => navigate(`${pathname}?mes=${chave(novo)}`, { replace: true, state }),
    [navigate, pathname, state],
  )

  const abrirDia = useCallback(
    (data: ISODate) => {
      if (!base) return
      // Hoje: a URL canônica (/hoje). Outro dia: /dia/:data, que volta ao
      // Calendário neste mês (retorno), com o state que o Calendário recebeu.
      if (data === base.hoje) navigate("/hoje")
      else
        navigate(`/dia/${data}`, {
          state: { origem: "/calendario", retorno: { caminho: `/calendario?mes=${chaveDoMes}`, state: state ?? null } },
        })
    },
    [base, navigate, chaveDoMes, state],
  )

  if (semUsuario) return <Navigate to="/onboarding" replace />
  if (!base) return null

  return (
    <CalendarioV2
      hoje={base.hoje}
      mes={mes}
      planos={base.planos}
      exercicios={base.exercicios}
      rotina={base.usuario.rotina_treino}
      registros={registros && registros.chave === chaveDoMes ? registros.lista : null}
      onIrParaMes={irParaMes}
      onAbrirDia={abrirDia}
    />
  )
}
