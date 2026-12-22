// Diário (/diario, /diario?era=<planoId>) — carga dos dados; a tela está em
// DiarioTela.tsx (fase 6b, ADR-0025). Só leitura: nada aqui grava.
//
// Leituras: Usuario, Planos e o banco de exercícios uma vez; depois, por
// trecho de meses, três leituras por período (Registros, Atividades livres e
// pesos) — nunca uma consulta por dia. Abre com o mês mais recente do alcance
// (e o anterior já lido, para a diferença de aderência do cartão do mês);
// cada "Carregar <mês>" lê só o mês que falta.
//
// Ao voltar de um dia aberto daqui, o state traz o mês mais antigo que estava
// carregado e a data tocada: a carga vai até esse mês e a tela devolve o foco
// à linha.

import { useCallback, useEffect, useMemo, useState } from "react"
import { Navigate, useLocation, useSearchParams } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { primeiroDia, somarDias } from "@/features/calendario/calendario-core"
import { formatarISODate } from "@/utils/data"
import type { AtividadeLivre, Exercicio, ISODate, Plano, RegistroDeAderencia, RegistroDePeso, Usuario } from "@/types"
import {
  alcanceDoDiario,
  chaveDoMes,
  lerEstadoDoDiario,
  mesAnteriorDaChave,
  partesDaChave,
  type ChaveMes,
  type FontesDoDiario,
} from "./diario-core"
import { DiarioTela } from "./DiarioTela"

interface Base {
  hoje: ISODate
  usuario: Usuario
  planos: readonly Plano[]
  exercicios: ReadonlyMap<string, Exercicio>
}

interface Dados {
  /** Primeiro dia já lido (os dados cobrem de `desde` até hoje). */
  desde: ISODate
  registros: readonly RegistroDeAderencia[]
  atividades: readonly AtividadeLivre[]
  pesos: readonly RegistroDePeso[]
}

const inicioDoMes = (chave: ChaveMes): ISODate => {
  const { ano, mes } = partesDaChave(chave)
  return primeiroDia(ano, mes)
}

// Uma carga por era filtrada: trocar ?era= (ou "Ver tudo") recomeça do zero,
// sem o state de entrada da vista anterior.
export function DiarioPage() {
  const [busca] = useSearchParams()
  const eraId = busca.get("era")
  return <DiarioCarga key={eraId ?? ""} eraId={eraId} />
}

function DiarioCarga({ eraId }: { eraId: string | null }) {
  const persistencia = usePersistencia()
  const { state } = useLocation()
  const [base, setBase] = useState<Base | null>(null)
  const [semUsuario, setSemUsuario] = useState(false)
  const [dados, setDados] = useState<Dados | null>(null)
  const [mostradoDesde, setMostradoDesde] = useState<ChaveMes | null>(null)
  const [carregando, setCarregando] = useState(false)

  // O state de entrada (volta de um dia) só vale para a carga inicial.
  const [entrada] = useState(() => lerEstadoDoDiario(state))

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
      setBase({
        hoje: formatarISODate(new Date()),
        usuario,
        planos,
        exercicios: new Map(exercicios.map((e) => [e.id, e])),
      })
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [persistencia])

  const alcance = useMemo(() => (base ? alcanceDoDiario(base.planos, base.hoje, eraId) : null), [base, eraId])

  const ler = useCallback(
    async (de: ISODate, ate: ISODate) => {
      const [registros, atividades, pesos] = await Promise.all([
        persistencia.registros.listarPorPeriodo(ID_USUARIO_LOCAL, de, ate),
        persistencia.atividades.listarPorPeriodo(ID_USUARIO_LOCAL, de, ate),
        persistencia.pesos.listarPorPeriodo(ID_USUARIO_LOCAL, de, ate),
      ])
      return { registros, atividades, pesos }
    },
    [persistencia],
  )

  // Carga inicial (e a cada troca de era): do mês mais recente do alcance —
  // ou do mês guardado no state, ao voltar — até hoje, com um mês a mais.
  useEffect(() => {
    if (!base || !alcance) return
    let ativo = true
    const topo = chaveDoMes(alcance.ate)
    const piso = chaveDoMes(alcance.de)
    const pedido = entrada.mesAte && entrada.mesAte <= topo ? entrada.mesAte : topo
    const desdeMostrado = pedido < piso ? piso : pedido
    const desde = inicioDoMes(mesAnteriorDaChave(desdeMostrado))
    void ler(desde, base.hoje).then((lido) => {
      if (!ativo) return
      setDados({ desde, ...lido })
      setMostradoDesde(desdeMostrado)
    })
    return () => {
      ativo = false
    }
  }, [base, alcance, entrada, ler])

  const carregarMesAnterior = useCallback(async () => {
    if (!base || !alcance || !dados || !mostradoDesde || carregando) return
    const proximo = mesAnteriorDaChave(mostradoDesde)
    if (proximo < chaveDoMes(alcance.de)) return
    // O mês que vai aparecer já está lido (a carga lê um mês adiante); lê o
    // seguinte, para o próximo toque ser imediato.
    const novoDesde = inicioDoMes(mesAnteriorDaChave(proximo))
    setCarregando(true)
    try {
      if (novoDesde < dados.desde) {
        const lido = await ler(novoDesde, somarDias(dados.desde, -1))
        setDados((d) =>
          d && {
            desde: novoDesde,
            registros: [...d.registros, ...lido.registros],
            atividades: [...d.atividades, ...lido.atividades],
            pesos: [...d.pesos, ...lido.pesos],
          },
        )
      }
      setMostradoDesde(proximo)
    } finally {
      setCarregando(false)
    }
  }, [base, alcance, dados, mostradoDesde, carregando, ler])

  const fontes = useMemo<FontesDoDiario | null>(
    () =>
      base && dados
        ? {
            hoje: base.hoje,
            planos: base.planos,
            registros: dados.registros,
            atividades: dados.atividades,
            pesos: dados.pesos,
            exercicios: base.exercicios,
            rotina: base.usuario.rotina_treino,
          }
        : null,
    [base, dados],
  )

  // Sem Usuario ainda (antes do onboarding): o lugar é o onboarding.
  if (semUsuario) return <Navigate to="/onboarding" replace />
  if (!base) return null

  return (
    <DiarioTela
      hoje={base.hoje}
      alcance={alcance}
      fontes={fontes}
      mostradoDesde={mostradoDesde}
      carregando={carregando}
      foco={entrada.foco ?? null}
      onCarregarMais={carregarMesAnterior}
    />
  )
}
