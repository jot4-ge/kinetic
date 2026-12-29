// Painel "Editar rotina" (ADR-0032): a rotina que a pessoa quer agora. Salvar grava
// no Usuário e não muda o Plano.

import { useState, type ReactNode } from "react"
import { Botao, Campo, Escolha, EscolhaMultipla, Painel } from "@/ui"
import { LOCAIS_DE_TREINO, NIVEIS_DE_EXPERIENCIA, TEMPOS_DE_TREINO } from "@/types"
import type { RotinaDesejada } from "@/types"
import { DIA_ABREVIADO, DIA_LETRA, DIA_NOME, ORDEM_DIAS } from "@/features/perfil/perfil-core"
import {
  LOCAL_LABEL, NIVEL_LABEL, RESTRICAO_LABEL, SUPLEMENTO_LABEL, formDaRotina, rotinaDoForm,
  type ErrosRotina, type FormRotina, type Restricao, type Suplemento,
} from "./rotina-informada-core"

const DIAS = ORDEM_DIAS.map((d) => ({ valor: d, rotulo: DIA_LETRA[d], nome: DIA_NOME[d] }))
const TEMPOS = TEMPOS_DE_TREINO.map((t) => ({ valor: String(t), rotulo: `${t} min` }))
const NIVEIS = NIVEIS_DE_EXPERIENCIA.map((n) => ({ valor: n, rotulo: NIVEL_LABEL[n] }))
const REFEICOES = ["3", "4", "5", "6"].map((n) => ({ valor: n, rotulo: n }))
const DIAS_LIVRES = [
  { valor: "nenhum" as const, rotulo: "Nenhum" },
  ...ORDEM_DIAS.map((d) => ({ valor: d, rotulo: DIA_ABREVIADO[d] })),
]
const REFEICOES_LIVRES = [
  { valor: "almoco", rotulo: "Almoço" },
  { valor: "jantar", rotulo: "Jantar" },
] as const
const RESTRICOES = (Object.keys(RESTRICAO_LABEL) as Restricao[]).map((r) => ({ valor: r, rotulo: RESTRICAO_LABEL[r] }))
const SUPLEMENTOS = (Object.keys(SUPLEMENTO_LABEL) as Suplemento[]).map((s) => ({ valor: s, rotulo: SUPLEMENTO_LABEL[s] }))

export interface PainelRotinaProps {
  aberto: boolean
  rotina: RotinaDesejada
  onFechar: () => void
  /** Grava. Quem abriu decide o que vem depois. */
  onSalvar: (rotina: RotinaDesejada) => Promise<void>
}

export function PainelRotina({ aberto, rotina, onFechar, onSalvar }: PainelRotinaProps) {
  return (
    <Painel aberto={aberto} onFechar={onFechar} titulo="Editar rotina">
      <FormularioRotina rotina={rotina} onSalvar={onSalvar} />
    </Painel>
  )
}

// O rótulo visível; o grupo já se apresenta ao leitor de tela pela própria legenda.
function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="painel-rotina__grupo">
      <span className="k-campo__rotulo" aria-hidden="true">
        {rotulo}
      </span>
      {children}
    </div>
  )
}

function FormularioRotina({ rotina, onSalvar }: Pick<PainelRotinaProps, "rotina" | "onSalvar">) {
  const [form, setForm] = useState<FormRotina>(() => formDaRotina(rotina))
  const [erros, setErros] = useState<ErrosRotina>({})
  const [erroGravar, setErroGravar] = useState<string | null>(null)
  const [gravando, setGravando] = useState(false)
  const mudar = <C extends keyof FormRotina>(campo: C) => (valor: FormRotina[C]) => setForm((f) => ({ ...f, [campo]: valor }))

  // Casa sem equipamento ainda não tem exercícios que bastem (ADR-0030): só
  // aparece para quem já a informou.
  const locais = LOCAIS_DE_TREINO.filter((l) => l !== "casa-sem-equipamento" || l === rotina.treino?.local)
    .map((l) => ({ valor: l, rotulo: LOCAL_LABEL[l] }))

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    const lida = rotinaDoForm(form, rotina)
    setErros(lida.ok ? {} : lida.erros)
    if (!lida.ok) return
    setErroGravar(null)
    setGravando(true)
    try {
      await onSalvar(lida.rotina)
    } catch (erro) {
      console.error("Falha ao salvar a rotina:", erro)
      setErroGravar("Não foi possível salvar. Tente de novo.")
      setGravando(false)
    }
  }

  return (
    <form className="painel-atividade painel-rotina" onSubmit={salvar} noValidate>
      <Grupo rotulo="Dias de treino">
        <EscolhaMultipla rotulo="Dias de treino" opcoes={DIAS} valores={form.dias} onChange={mudar("dias")} colunas={7} className="painel-rotina__dias" />
      </Grupo>
      <Grupo rotulo="Tempo por treino">
        <Escolha rotulo="Tempo por treino" opcoes={TEMPOS} valor={form.tempo} onChange={mudar("tempo")} colunas={4} variante="segmentada" />
      </Grupo>
      <Grupo rotulo="Experiência">
        <Escolha rotulo="Experiência" opcoes={NIVEIS} valor={form.experiencia} onChange={mudar("experiencia")} variante="segmentada" />
      </Grupo>
      <Grupo rotulo="Local">
        <Escolha rotulo="Local" opcoes={locais} valor={form.local} onChange={mudar("local")} colunas={locais.length} variante="segmentada" />
      </Grupo>
      <Grupo rotulo="Refeições por dia">
        <Escolha rotulo="Refeições por dia" opcoes={REFEICOES} valor={form.refeicoes} onChange={mudar("refeicoes")} colunas={4} variante="segmentada" />
      </Grupo>
      <Grupo rotulo="Dia da Refeição Livre">
        <Escolha rotulo="Dia da Refeição Livre" opcoes={DIAS_LIVRES} valor={form.diaLivre} onChange={mudar("diaLivre")} colunas={4} />
      </Grupo>
      {form.diaLivre !== "nenhum" ? (
        <Grupo rotulo="Qual refeição é livre">
          <Escolha rotulo="Qual refeição é livre" opcoes={REFEICOES_LIVRES} valor={form.refeicaoLivre} onChange={mudar("refeicaoLivre")} colunas={2} variante="segmentada" />
        </Grupo>
      ) : null}
      <Grupo rotulo="O que evitar">
        <EscolhaMultipla rotulo="O que evitar" opcoes={RESTRICOES} valores={form.restricoes} onChange={mudar("restricoes")} colunas={2} />
        <p className="painel-atividade__texto">O filtro ajuda, mas não é garantia. Confira os rótulos.</p>
      </Grupo>
      <Grupo rotulo="Suplementos que você usa">
        <EscolhaMultipla rotulo="Suplementos que você usa" opcoes={SUPLEMENTOS} valores={form.suplementos} onChange={mudar("suplementos")} colunas={2} />
      </Grupo>
      <div className="painel-atividade__campos painel-atividade__campos--dois">
        <Campo rotulo="Acordar" type="time" value={form.acordar} onChange={(e) => mudar("acordar")(e.target.value)} erro={erros.acordar} />
        <Campo rotulo="Dormir" type="time" value={form.dormir} onChange={(e) => mudar("dormir")(e.target.value)} erro={erros.dormir} />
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
