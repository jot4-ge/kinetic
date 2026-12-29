// O primeiro uso, por passos (ADR-0033). Aqui só há o rascunho em memória, a navegação
// entre passos e a gravação; as regras vivem em fluxo-core.
//
// O passo mora no endereço (?passo=), para o voltar do aparelho voltar um passo. As
// respostas não: recarregar recomeça do primeiro.

import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Passo } from "@/ui"
import type { Usuario } from "@/types"
import { usePersistencia } from "@/providers/persistencia-context"
import { RestaurarBackup } from "@/features/backup/RestaurarBackup"
import { ID_USUARIO_LOCAL } from "./onboarding-core"
import {
  PASSOS, RASCUNHO_INICIAL, gerarDoRascunho, passoAnterior, passoSeguinte, posicaoDoPasso, primeiroPendente,
  resolverPasso, temErros, type IdPasso,
} from "./fluxo-core"
import { RevisaoDoPlano } from "./RevisaoDoPlano"
import { TelaDoPasso } from "./TelaDoPasso"

// `de`: o passo que abriu este, então o voltar do histórico leva a ele. `edicao`: aberto
// pela revisão, e continuar volta a ela.
interface EstadoDaNavegacao {
  de?: IdPasso
  edicao?: boolean
}

const DEPS = { gerarId: () => crypto.randomUUID(), agora: () => new Date() }
const APOIO: Partial<Record<IdPasso, string>> = {
  voce: "Estes dados definem suas metas.",
  objetivo: "O treino já conta no nível de atividade.",
  treino: "Define quais e quantos exercícios entram.",
}

export function FluxoOnboarding({ usuario }: { usuario: Usuario | null }) {
  const persistencia = usePersistencia()
  const navigate = useNavigate()
  const { search, state } = useLocation()
  const { de, edicao } = (state ?? {}) as EstadoDaNavegacao

  const [rascunho, setRascunho] = useState(RASCUNHO_INICIAL)
  // Os erros só aparecem depois de tentar continuar; daí em diante, acompanham a digitação.
  const [tentativa, setTentativa] = useState<{ passo: IdPasso; vez: number } | null>(null)
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [gravando, setGravando] = useState(false)

  const pedido = new URLSearchParams(search).get("passo")
  const passo = resolverPasso(rascunho, pedido)
  const anterior = passoAnterior(rascunho, passo.id)
  const erros = tentativa?.passo === passo.id ? passo.validar(rascunho) : {}

  const irPara = (id: IdPasso, estado: EstadoDaNavegacao = {}, replace = false) =>
    navigate(`/onboarding?passo=${id}`, { state: estado, replace })

  // O endereço acompanha o passo mostrado: sem ?passo=, ou com um que ainda não dá para abrir.
  useEffect(() => {
    if (pedido !== passo.id) navigate(`/onboarding?passo=${passo.id}`, { replace: true })
  }, [navigate, pedido, passo.id])

  // Trocar de passo volta ao topo e leva o foco ao título, para o leitor de tela.
  const titulo = useRef<HTMLHeadingElement>(null)
  const mostrado = useRef(passo.id)
  useEffect(() => {
    if (mostrado.current === passo.id) return
    mostrado.current = passo.id
    window.scrollTo({ top: 0, behavior: "instant" })
    titulo.current?.focus({ preventScroll: true })
  }, [passo.id])

  // Com erro, o foco vai ao primeiro campo que precisa de ajuste.
  useEffect(() => {
    if (tentativa) document.querySelector<HTMLElement>(".k-passo [aria-invalid=true], .k-passo .k-escolha--erro input")?.focus()
  }, [tentativa])

  const naRevisao = passo.id === "revisao"
  const gerado = useMemo(() => {
    if (!naRevisao) return null
    try {
      return gerarDoRascunho(rascunho, DEPS, usuario)
    } catch (erro) {
      console.error("Falha ao montar o plano:", erro)
      return null
    }
  }, [naRevisao, rascunho, usuario])

  async function gravar() {
    setErroGravar(null)
    setGravando(true)
    try {
      // Lido agora, não na abertura: outra aba pode ter mudado o Usuario. O Motor é
      // determinístico: o Plano é o que a revisão mostrou.
      const atual = await persistencia.usuarios.buscar(ID_USUARIO_LOCAL)
      const { usuario: novo, plano } = gerarDoRascunho(rascunho, DEPS, atual)
      await persistencia.planos.arquivarEAtivar(plano, plano.vigencia.inicio)
      await persistencia.usuarios.salvar(novo)
      navigate("/hoje", { replace: true })
    } catch (erro) {
      console.error("Falha ao gerar o plano:", erro)
      setErroGravar("Não foi possível salvar o plano. Tente de novo.")
      setGravando(false)
    }
  }

  function continuar() {
    if (naRevisao) {
      if (gerado) void gravar()
      return
    }
    if (temErros(passo.validar(rascunho))) {
      setTentativa((t) => ({ passo: passo.id, vez: (t?.vez ?? 0) + 1 }))
      return
    }
    setTentativa(null)
    if (!edicao) {
      irPara(passoSeguinte(rascunho, passo.id)!.id, { de: passo.id })
      return
    }
    // A mudança pode ter aberto outra pergunta (de zero dias para algum).
    const pendente = primeiroPendente(rascunho, "revisao")
    if (pendente) irPara(pendente.id, { edicao: true }, true)
    else navigate(-1)
  }

  function voltar() {
    if (edicao || de === anterior?.id) navigate(-1)
    else if (anterior) irPara(anterior.id, {}, true)
  }

  return (
    <Passo
      key={passo.id}
      {...posicaoDoPasso(passo.id)}
      titulo={passo.titulo}
      apoio={APOIO[passo.id]}
      ornamento={naRevisao}
      refTitulo={titulo}
      onVoltar={anterior || edicao ? voltar : undefined}
      onContinuar={continuar}
      rotuloContinuar={naRevisao ? (gravando ? "Gerando…" : "Gerar plano") : "Continuar"}
      ocupado={gravando}
      erro={naRevisao && !gerado ? "Não foi possível montar o plano. Revise suas respostas." : erroGravar}
      // Aparelho novo: em vez de responder, trazer tudo de um backup (ADR-0026).
      depois={passo.id === PASSOS[0].id && !edicao ? <RestaurarBackup /> : null}
    >
      {passo.id === "revisao" ? (
        gerado ? (
          <RevisaoDoPlano rascunho={rascunho} plano={gerado.plano} avisos={gerado.avisos} onEditar={(id) => irPara(id, { edicao: true })} />
        ) : null
      ) : (
        <TelaDoPasso passo={passo.id} rascunho={rascunho} erros={erros} onChange={setRascunho} />
      )}
    </Passo>
  )
}
