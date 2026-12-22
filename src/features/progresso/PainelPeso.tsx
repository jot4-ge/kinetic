// Painel "Registrar peso" (fase 5): o peso de hoje e a lista "Últimos",
// editável e sem apagar (ADR-0018). O Progresso é o único lugar que registra
// peso. Validação, criação e carimbo de edição vêm de progresso-peso-core
// (os mesmos da tela antiga); aqui só o formulário.

import { useState, type FormEvent } from "react"
import { Botao, Campo, Painel } from "@/ui"
import type { ISODate, ISOTimestamp, RegistroDePeso, RegistroPesoId } from "@/types"
import { ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { carimbarEdicaoPeso, pesosRecentes, resolverRegistroPeso, validarPesoInput } from "./progresso-peso-core"
import { formatarDataCurta, formatarPeso } from "./progresso-core"

export interface PainelPesoProps {
  aberto: boolean
  hoje: ISODate
  pesos: readonly RegistroDePeso[]
  onFechar: () => void
  onSalvar: (registro: RegistroDePeso) => Promise<void>
}

const ERRO_GRAVAR = "Não foi possível salvar. Tente de novo."

export function PainelPeso({ aberto, hoje, pesos, onFechar, onSalvar }: PainelPesoProps) {
  return (
    <Painel aberto={aberto} onFechar={onFechar} titulo="Registrar peso">
      {aberto ? <Conteudo hoje={hoje} pesos={pesos} onFechar={onFechar} onSalvar={onSalvar} /> : null}
    </Painel>
  )
}

function Conteudo({ hoje, pesos, onFechar, onSalvar }: Omit<PainelPesoProps, "aberto">) {
  const pesoHoje = pesos.find((p) => p.data === hoje) ?? null
  const recentes = pesosRecentes(pesos, hoje)
  return (
    <div className="painel-peso">
      <PesoDeHoje pesoHoje={pesoHoje} hoje={hoje} onFechar={onFechar} onSalvar={onSalvar} />
      {recentes.length > 0 ? (
        <section className="painel-peso__ultimos" aria-labelledby="painel-peso-ultimos">
          <h3 id="painel-peso-ultimos" className="ui-etiqueta painel-peso__titulo">
            Últimos
          </h3>
          <ul className="painel-peso__lista">
            {recentes.map((r) => (
              <LinhaUltimo key={r.id} registro={r} onSalvar={onSalvar} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function PesoDeHoje({
  pesoHoje,
  hoje,
  onFechar,
  onSalvar,
}: {
  pesoHoje: RegistroDePeso | null
  hoje: ISODate
  onFechar: () => void
  onSalvar: (registro: RegistroDePeso) => Promise<void>
}) {
  const [valor, setValor] = useState(pesoHoje ? formatarPeso(pesoHoje.peso_kg) : "")
  const [erro, setErro] = useState<string | undefined>()
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [gravando, setGravando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const lido = validarPesoInput(valor)
    if ("erro" in lido) {
      setErro(lido.erro)
      return
    }
    setErro(undefined)
    setGravando(true)
    try {
      const contexto = {
        id: crypto.randomUUID() as RegistroPesoId,
        usuario_id: pesoHoje?.usuario_id ?? ID_USUARIO_LOCAL,
        data: hoje,
        criado_em: new Date().toISOString() as ISOTimestamp,
      }
      const resolvido = resolverRegistroPeso(pesoHoje, lido.valor, contexto)
      await onSalvar(carimbarEdicaoPeso(resolvido, pesoHoje !== null, () => new Date()))
      onFechar()
    } catch (falha) {
      console.error("Falha ao salvar o peso:", falha)
      setErroGravar(ERRO_GRAVAR)
    } finally {
      setGravando(false)
    }
  }

  return (
    <form className="painel-peso__hoje" onSubmit={salvar} noValidate>
      <Campo
        rotulo="Peso de hoje (kg)"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="78,4"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        erro={erro}
        dica="Um por dia. Pesar-se em jejum ajuda a comparar."
      />
      {erroGravar ? (
        <p className="painel-peso__erro" role="alert">
          {erroGravar}
        </p>
      ) : null}
      <Botao type="submit" grande disabled={gravando}>
        {pesoHoje ? "Atualizar" : "Salvar"}
      </Botao>
    </form>
  )
}

function LinhaUltimo({ registro, onSalvar }: { registro: RegistroDePeso; onSalvar: (r: RegistroDePeso) => Promise<void> }) {
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(formatarPeso(registro.peso_kg))
  const [erro, setErro] = useState<string | undefined>()
  const data = formatarDataCurta(registro.data)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const lido = validarPesoInput(valor)
    if ("erro" in lido) {
      setErro(lido.erro)
      return
    }
    try {
      await onSalvar(carimbarEdicaoPeso({ ...registro, peso_kg: lido.valor }, true, () => new Date()))
      setErro(undefined)
      setEditando(false)
    } catch (falha) {
      console.error("Falha ao corrigir o peso:", falha)
      setErro(ERRO_GRAVAR)
    }
  }

  function cancelar() {
    setEditando(false)
    setValor(formatarPeso(registro.peso_kg))
    setErro(undefined)
  }

  if (editando) {
    return (
      <li className="painel-peso__linha is-editando">
        <form className="painel-peso__editar" onSubmit={salvar} noValidate>
          <Campo
            rotulo={`Peso de ${data} (kg)`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            erro={erro}
            autoFocus
          />
          <div className="painel-peso__acoes">
            <Botao type="button" variante="fantasma" onClick={cancelar}>
              Cancelar
            </Botao>
            <Botao type="submit" variante="secundario">
              Salvar
            </Botao>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="painel-peso__linha">
      <span className="ui-dado painel-peso__data">{data}</span>
      <span className="ui-dado painel-peso__valor">{formatarPeso(registro.peso_kg)} kg</span>
      <Botao variante="fantasma" onClick={() => setEditando(true)} aria-label={`Editar o peso de ${data}`}>
        Editar
      </Botao>
    </li>
  )
}
