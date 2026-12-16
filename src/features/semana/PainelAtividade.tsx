// Painel "Adicionar atividade" (ADR-0023): tipo (chips), nome quando "Outra",
// dia, hora e duração. O mesmo painel edita e remove (remoção em dois toques).
// Usado pela Semana, pela Hoje e por /dia/:data; quem grava é o chamador.

import { useState } from "react"
import { Botao, Campo, Escolha, Painel } from "@/ui"
import { NOME_OUTRA_MAX, type AtividadeLivre, type AtividadeLivreId, type ISODate } from "@/types"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import {
  TIPOS_ATIVIDADE, formDeAtividade, formNovo, montarAtividade, type ErrosAtividade, type FormAtividade,
  type TipoNoFormulario,
} from "./atividade-livre-core"

export type AlvoPainelAtividade = { readonly nova: ISODate } | { readonly editar: AtividadeLivre }

export interface PainelAtividadeProps {
  /** null = fechado. */
  alvo: AlvoPainelAtividade | null
  onFechar: () => void
  onSalvar: (atividade: AtividadeLivre) => Promise<void>
  onRemover: (id: AtividadeLivreId) => Promise<void>
}

export function PainelAtividade({ alvo, onFechar, onSalvar, onRemover }: PainelAtividadeProps) {
  const editando = alvo !== null && "editar" in alvo
  return (
    <Painel aberto={alvo !== null} onFechar={onFechar} titulo={editando ? "Editar atividade" : "Adicionar atividade"}>
      {/* key: cada abertura recomeça o formulário do zero. */}
      {alvo ? (
        <FormularioAtividade
          key={"editar" in alvo ? alvo.editar.id : alvo.nova}
          alvo={alvo}
          onFechar={onFechar}
          onSalvar={onSalvar}
          onRemover={onRemover}
        />
      ) : null}
    </Painel>
  )
}

function FormularioAtividade({
  alvo,
  onFechar,
  onSalvar,
  onRemover,
}: {
  alvo: AlvoPainelAtividade
  onFechar: () => void
  onSalvar: (atividade: AtividadeLivre) => Promise<void>
  onRemover: (id: AtividadeLivreId) => Promise<void>
}) {
  const existente = "editar" in alvo ? alvo.editar : null
  const [form, setForm] = useState<FormAtividade>(() => (existente ? formDeAtividade(existente) : formNovo((alvo as { nova: ISODate }).nova)))
  const [erros, setErros] = useState<ErrosAtividade>({})
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false)
  const [gravando, setGravando] = useState(false)

  const mudar = (campo: keyof FormAtividade) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }))

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    const resultado = montarAtividade(
      form,
      existente
        ? { existente }
        : { nova: { id: crypto.randomUUID() as AtividadeLivreId, usuario_id: ID_USUARIO_LOCAL } },
      new Date(),
    )
    if (!resultado.ok) {
      setErros(resultado.erros)
      return
    }
    setErros({})
    setGravando(true)
    try {
      await onSalvar(resultado.atividade)
      onFechar()
    } catch (erro) {
      console.error("Falha ao salvar a atividade:", erro)
      setErroGravar("Não foi possível salvar. Tente de novo.")
    } finally {
      setGravando(false)
    }
  }

  async function remover() {
    if (!existente) return
    if (!confirmandoRemocao) {
      setConfirmandoRemocao(true)
      return
    }
    setGravando(true)
    try {
      await onRemover(existente.id)
      onFechar()
    } catch (erro) {
      console.error("Falha ao remover a atividade:", erro)
      setErroGravar("Não foi possível remover. Tente de novo.")
    } finally {
      setGravando(false)
    }
  }

  return (
    <form className="painel-atividade" onSubmit={salvar} noValidate>
      <Escolha<TipoNoFormulario>
        rotulo="Tipo de atividade"
        opcoes={TIPOS_ATIVIDADE.map((t) => ({ valor: t.id, rotulo: t.rotulo }))}
        valor={form.tipo}
        onChange={(tipo) => setForm((f) => ({ ...f, tipo }))}
        erro={erros.tipo}
      />
      {form.tipo === "Outra" ? (
        <Campo
          rotulo="Nome da atividade"
          value={form.nome}
          maxLength={NOME_OUTRA_MAX}
          onChange={(e) => mudar("nome")(e.target.value)}
          erro={erros.nome}
          autoComplete="off"
        />
      ) : null}
      <div className="painel-atividade__campos">
        <Campo rotulo="Dia" type="date" value={form.data} onChange={(e) => mudar("data")(e.target.value)} erro={erros.data} />
        <Campo rotulo="Hora" type="time" value={form.horario} onChange={(e) => mudar("horario")(e.target.value)} erro={erros.horario} />
        <Campo
          rotulo="Duração (min)"
          type="number"
          inputMode="numeric"
          min={1}
          max={600}
          value={form.duracao}
          onChange={(e) => mudar("duracao")(e.target.value)}
          erro={erros.duracao}
        />
      </div>
      <p className="painel-atividade__nota">
        Entra como <span className="painel-atividade__destaque">atividade livre</span>. Aparece na Semana e não altera o
        seu Plano nem as metas.
      </p>
      {erroGravar ? (
        <p className="painel-atividade__erro" role="alert">
          {erroGravar}
        </p>
      ) : null}
      <Botao type="submit" grande disabled={gravando}>
        {existente ? "Salvar" : "Adicionar à semana"}
      </Botao>
      {existente ? (
        <Botao variante="fantasma" disabled={gravando} onClick={() => void remover()} aria-live="polite">
          {confirmandoRemocao ? "Toque de novo para remover" : "Remover atividade"}
        </Botao>
      ) : null}
    </form>
  )
}
