// Onboarding — /onboarding. Dois modos, derivados do estado persistido (não da
// URL), via resolverModo:
//   "inicial"     — primeiro uso: os passos do ADR-0033 (FluxoOnboarding).
//   "regeneracao" — já há Plano Ativo: o formulário "Novo plano", deste arquivo,
//                   pré-preenchido com os dados atuais; submissão pede
//                   confirmação (o novo Plano arquiva o atual, ADR-0002) antes
//                   de gerar. Cancelar não persiste nada.
//
// Se o Motor ajustou o objetivo ou a meta (ADR-0029), a confirmação mostra os
// avisos, antes de gravar.
//
// Quem tem Rotina informada (ADR-0032) vê o resumo dela acima do formulário, e o
// Plano sai dessa rotina. Sem ela, nada muda.
//
// A lógica de domínio (validação, montagem do Usuario/Plano, decisão de modo e
// pré-preenchimento) vive em onboarding-core.ts. Aqui só há estado de
// formulário, apresentação (tokens do brand.md) e orquestração.

import { useEffect, useState, type CSSProperties } from "react"
import { Navigate, useLocation, useNavigate } from "react-router-dom"
import { usePersistencia } from "@/providers/persistencia-context"
import type { AvisoDaGeracao, EntradaCalculo } from "@/motor-geracao"
import type { Usuario } from "@/types"
import { ResumoDaRotina } from "@/features/rotina-informada/ResumoDaRotina"
import { conferirPeriodo } from "@/features/rotina-informada/rotina-informada-core"
import {
  validarFormulario,
  construirUsuarioEPlano,
  resolverModo,
  formularioDeUsuario,
  FATOR_LABEL,
  ID_USUARIO_LOCAL,
  NOME_TAMANHO_MAXIMO,
  type FormularioBruto,
  type ErrosValidacao,
} from "./onboarding-core"
import { FluxoOnboarding } from "./FluxoOnboarding"

const OPCOES_SEXO = [
  { valor: "M", rotulo: "Masculino" },
  { valor: "F", rotulo: "Feminino" },
]

const OPCOES_FATOR = Object.entries(FATOR_LABEL).map(([valor, rotulo]) => ({ valor, rotulo }))

const OPCOES_OBJETIVO = [
  { valor: "Cutting", rotulo: "Cutting" },
  { valor: "Manutencao", rotulo: "Manutenção" },
  { valor: "Bulk", rotulo: "Bulk" },
  { valor: "Recomposicao", rotulo: "Recomposição" },
]

const estiloRotulo: CSSProperties = {
  display: "block",
  fontSize: "13px",
  color: "var(--text-muted)",
  marginBottom: "var(--space-2)",
}

const estiloCampo: CSSProperties = {
  width: "100%",
  minHeight: "var(--touch-target-min)",
  padding: "var(--space-2) var(--space-3)",
  background: "var(--bg)",
  color: "var(--text)",
  border: "1px solid var(--border-hairline)",
  borderRadius: "var(--radius-sm)",
  fontFamily: "var(--font-body)",
  fontSize: "15px",
}

const estiloErro: CSSProperties = {
  color: "var(--feedback-erro)",
  fontSize: "13px",
  marginTop: "var(--space-1)",
}

function Campo({
  id,
  rotulo,
  erro,
  children,
}: {
  id: string
  rotulo: string
  erro?: string
  children: React.ReactNode
}) {
  return (
    <div style={{ marginBottom: "var(--space-4)" }}>
      <label htmlFor={id} style={estiloRotulo}>
        {rotulo}
      </label>
      {children}
      {erro && (
        <p id={`${id}-erro`} style={estiloErro}>
          {erro}
        </p>
      )}
    </div>
  )
}

const construir = (entrada: EntradaCalculo & { nome: string }, atual: Usuario | null) =>
  construirUsuarioEPlano(
    entrada, { gerarId: () => crypto.randomUUID(), agora: () => new Date() }, atual, atual?.rotina_informada,
  )

// O que impede de gerar com a rotina desta pessoa, já dizendo o que ajustar.
const problemaDaRotina = (usuario: Usuario | null) =>
  usuario?.rotina_informada ? (conferirPeriodo(usuario.rotina_informada, usuario.rotina_treino)?.texto ?? null) : null

export function OnboardingPage() {
  const persistencia = usePersistencia()
  const { search } = useLocation()
  // undefined = ainda lendo.
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined)

  useEffect(() => {
    let ativo = true
    void persistencia.usuarios.buscar(ID_USUARIO_LOCAL).then((u) => {
      if (ativo) setUsuario(u)
    })
    return () => {
      ativo = false
    }
  }, [persistencia])

  // Enquanto decide o modo (leitura do Usuario), não pisca o formulário vazio.
  if (usuario === undefined) return null
  if (!usuario || resolverModo(usuario) === "inicial") return <FluxoOnboarding usuario={usuario} />
  // Os passos já terminaram: é o voltar do aparelho, depois de gerar o primeiro Plano.
  if (new URLSearchParams(search).has("passo")) return <Navigate to="/hoje" replace />
  return <NovoPlano usuario={usuario} />
}

function NovoPlano({ usuario }: { usuario: Usuario }) {
  const persistencia = usePersistencia()
  const navigate = useNavigate()

  // Abre com os dados atuais (o Usuario é a fonte canônica da biometria): a pessoa só
  // ajusta o que mudou.
  const [form, setForm] = useState<FormularioBruto>(() => formularioDeUsuario(usuario))
  const [erros, setErros] = useState<ErrosValidacao>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  // Etapa de confirmação: antes de arquivar o Plano atual, o usuário confirma a
  // consequência. Cancelar volta ao formulário sem persistir nada.
  const [confirmando, setConfirmando] = useState(false)
  const [avisos, setAvisos] = useState<readonly AvisoDaGeracao[]>([])

  function atualizar(campo: keyof FormularioBruto, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  // Persiste de fato, após confirmar: gera o novo Plano e arquiva o Ativo.
  async function gerar() {
    const resultado = validarFormulario(form)
    if (!resultado.ok) {
      // Guarda defensiva: a confirmação só é alcançada com o formulário válido,
      // mas se algo mudou, volta ao formulário mostrando os erros.
      setErros(resultado.erros)
      setConfirmando(false)
      return
    }
    setEnviando(true)
    try {
      // Lido agora, não na abertura: outra aba pode ter mudado a Rotina de treino.
      const atual = await persistencia.usuarios.buscar(ID_USUARIO_LOCAL)
      const problema = problemaDaRotina(atual)
      if (problema) {
        setErroGeral(problema)
        setEnviando(false)
        setConfirmando(false)
        return
      }
      const { usuario, plano } = construir(resultado.valor, atual)
      // ADR-0002: instala o novo Plano como Ativo e arquiva o anterior
      // atomicamente. A data de arquivamento do anterior é o próprio início do
      // novo (vigencia.inicio = hoje): Períodos de Vigência contíguos, sem lacuna
      // nem sobreposição.
      await persistencia.planos.arquivarEAtivar(plano, plano.vigencia.inicio)
      // O ponteiro plano_ativo_id é atualizado depois, fora da transação de
      // troca: buscarAtivo resolve pelo índice, não pelo ponteiro, então a
      // invariante de "um único Plano Ativo" não depende desta escrita.
      await persistencia.usuarios.salvar(usuario)
      navigate("/hoje", { replace: true })
    } catch (erro) {
      console.error("Falha ao gerar o plano:", erro)
      setErroGeral("Não foi possível salvar o plano. Tente de novo.")
      setEnviando(false)
      setConfirmando(false)
    }
  }

  function aoEnviar(evento: React.FormEvent) {
    evento.preventDefault()
    setErroGeral(null)

    const resultado = validarFormulario(form)
    if (!resultado.ok) {
      setErros(resultado.erros)
      return
    }
    setErros({})
    const problema = problemaDaRotina(usuario)
    if (problema) {
      setErroGeral(problema)
      return
    }

    // Exige confirmação (arquiva o Plano atual) antes de gerar.
    setAvisos(construir(resultado.valor, usuario).avisos)
    setConfirmando(true)
  }

  const props = (campo: keyof FormularioBruto) => ({
    id: campo,
    value: form[campo],
    "aria-invalid": erros[campo] ? true : undefined,
    "aria-describedby": erros[campo] ? `${campo}-erro` : undefined,
    style: estiloCampo,
  })

  // Etapa de confirmação: estado do formulário preservado
  // por trás; cancelar apenas volta, sem tocar em nada persistido.
  if (confirmando) {
    return (
      <section style={{ paddingTop: "var(--space-5)" }}>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "26px",
            fontWeight: 500,
            color: "var(--text)",
            marginBottom: "var(--space-2)",
          }}
        >
          Gerar novo plano
        </h1>
        <div
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-hairline)",
            borderRadius: "var(--radius-lg)",
            padding: "var(--space-5)",
            marginTop: "var(--space-3)",
          }}
        >
          {avisos.length > 0 && (
            <div role="alert" style={{ marginBottom: "var(--space-5)" }}>
              {avisos.map((aviso) => (
                <p key={aviso.tipo} style={{ color: "var(--text)", marginBottom: "var(--space-3)" }}>
                  {aviso.texto}
                </p>
              ))}
            </div>
          )}
          <p style={{ color: "var(--text)", marginBottom: "var(--space-3)" }}>
            Isto arquiva seu plano atual.
          </p>
          <p style={{ color: "var(--text-muted)", marginBottom: "var(--space-5)", fontSize: "14px" }}>
            Ele deixa de ser o ativo, mas continua consultável no histórico com os
            registros que você fez durante sua vigência.
          </p>

          {erroGeral && (
            <p style={{ ...estiloErro, marginBottom: "var(--space-4)" }}>{erroGeral}</p>
          )}

          <button
            type="button"
            onClick={() => void gerar()}
            disabled={enviando}
            style={{
              width: "100%",
              minHeight: "var(--touch-target-min)",
              padding: "var(--space-3) var(--space-4)",
              background: "var(--accent)",
              color: "var(--on-accent)",
              border: "none",
              borderRadius: "var(--radius-sm)",
              fontFamily: "var(--font-body)",
              fontWeight: "var(--font-weight-emphasis)",
              fontSize: "15px",
              cursor: enviando ? "default" : "pointer",
              opacity: enviando ? 0.7 : 1,
            }}
          >
            {enviando ? "Gerando…" : "Arquivar plano atual e gerar"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmando(false)}
            disabled={enviando}
            style={{
              width: "100%",
              minHeight: "var(--touch-target-min)",
              marginTop: "var(--space-3)",
              padding: "var(--space-3) var(--space-4)",
              background: "transparent",
              color: "var(--text)",
              border: "1px solid var(--border-hairline)",
              borderRadius: "var(--radius-sm)",
              fontFamily: "var(--font-body)",
              fontSize: "15px",
              cursor: enviando ? "default" : "pointer",
            }}
          >
            Cancelar
          </button>
        </div>
      </section>
    )
  }

  return (
    <section style={{ paddingTop: "var(--space-5)" }}>
      <h1
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "26px",
          fontWeight: 500,
          color: "var(--text)",
          marginBottom: "var(--space-2)",
        }}
      >
        Novo plano
      </h1>
      <p style={{ color: "var(--text-muted)", marginBottom: "var(--space-5)" }}>
        Ajuste o que mudou desde o plano atual.
      </p>

      {usuario.rotina_informada ? (
        <section className="rotina-do-plano" aria-labelledby="rotina-do-plano-titulo">
          <h2 id="rotina-do-plano-titulo" className="ui-titulo-secao rotina-do-plano__titulo">
            Sua rotina
          </h2>
          <ResumoDaRotina rotina={usuario.rotina_informada} />
          <p className="rotina-do-plano__nota">O plano novo segue esta rotina. Para mudar, use Editar rotina, no Perfil.</p>
        </section>
      ) : null}

      <form
        onSubmit={aoEnviar}
        noValidate
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-hairline)",
          borderRadius: "var(--radius-lg)",
          padding: "var(--space-5)",
        }}
      >
        <Campo id="nome" rotulo="Nome" erro={erros.nome}>
          <input
            {...props("nome")}
            type="text"
            autoComplete="name"
            required
            maxLength={NOME_TAMANHO_MAXIMO}
            onChange={(e) => atualizar("nome", e.target.value)}
          />
        </Campo>

        <Campo id="sexo" rotulo="Sexo" erro={erros.sexo}>
          <select
            {...props("sexo")}
            onChange={(e) => atualizar("sexo", e.target.value)}
          >
            <option value="">Selecione</option>
            {OPCOES_SEXO.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </Campo>

        <Campo id="idade" rotulo="Idade" erro={erros.idade}>
          <input
            {...props("idade")}
            type="number"
            inputMode="numeric"
            onChange={(e) => atualizar("idade", e.target.value)}
          />
        </Campo>

        <Campo id="peso_kg" rotulo="Peso (kg)" erro={erros.peso_kg}>
          <input
            {...props("peso_kg")}
            type="number"
            inputMode="decimal"
            step="0.1"
            onChange={(e) => atualizar("peso_kg", e.target.value)}
          />
        </Campo>

        <Campo id="altura_cm" rotulo="Altura (cm)" erro={erros.altura_cm}>
          <input
            {...props("altura_cm")}
            type="number"
            inputMode="numeric"
            onChange={(e) => atualizar("altura_cm", e.target.value)}
          />
        </Campo>

        <Campo id="fator_atividade" rotulo="Nível de atividade" erro={erros.fator_atividade}>
          <select
            {...props("fator_atividade")}
            onChange={(e) => atualizar("fator_atividade", e.target.value)}
          >
            <option value="">Selecione</option>
            {OPCOES_FATOR.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </Campo>

        <Campo id="objetivo" rotulo="Objetivo" erro={erros.objetivo}>
          <select
            {...props("objetivo")}
            onChange={(e) => atualizar("objetivo", e.target.value)}
          >
            <option value="">Selecione</option>
            {OPCOES_OBJETIVO.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </Campo>

        {erroGeral && (
          <p role="alert" style={{ ...estiloErro, marginBottom: "var(--space-4)" }}>{erroGeral}</p>
        )}

        <button
          type="submit"
          disabled={enviando}
          style={{
            width: "100%",
            minHeight: "var(--touch-target-min)",
            marginTop: "var(--space-2)",
            padding: "var(--space-3) var(--space-4)",
            background: "var(--accent)",
            color: "var(--on-accent)",
            border: "none",
            borderRadius: "var(--radius-sm)",
            fontFamily: "var(--font-body)",
            fontWeight: "var(--font-weight-emphasis)",
            fontSize: "15px",
            cursor: enviando ? "default" : "pointer",
            opacity: enviando ? 0.7 : 1,
          }}
        >
          {enviando ? "Gerando…" : "Continuar"}
        </button>
      </form>
    </section>
  )
}
