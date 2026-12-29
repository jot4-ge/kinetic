// O conteúdo de cada passo do onboarding (ADR-0033). A moldura é Passo, de src/ui; as
// regras são de fluxo-core.

import type { ReactNode } from "react"
import { Campo, Cartao, Escolha, EscolhaMultipla } from "@/ui"
import type { DiaDaSemana, FatorAtividade, ObjetivoDePlano, RefeicoesPorDia, TempoDeTreino } from "@/types"
import { NIVEIS_DE_EXPERIENCIA, TEMPOS_DE_TREINO } from "@/types"
import { MAIORIDADE } from "@/motor-geracao"
import { DIA_LETRA, DIA_NOME, OBJETIVO_LABEL, ORDEM_DIAS } from "@/features/perfil/perfil-core"
import { LOCAL_LABEL, NIVEL_LABEL } from "@/features/rotina-informada/rotina-informada-core"
import { FATOR_LABEL, NOME_TAMANHO_MAXIMO, type FormularioBruto } from "./onboarding-core"
import {
  avisaAvancado, avisaCutting, horarioDoDia, horariosPropostos, marcarDias, marcarSemTreino, marcarVariaPorDia,
  type ErrosDoPasso, type IdPasso, type Rascunho,
} from "./fluxo-core"

const SEXOS = [{ valor: "F", rotulo: "Feminino" }, { valor: "M", rotulo: "Masculino" }] as const
const OBJETIVOS = (Object.keys(OBJETIVO_LABEL) as ObjetivoDePlano[]).map((o) => ({ valor: o, rotulo: OBJETIVO_LABEL[o] }))
const APOIO_DO_FATOR: Record<FatorAtividade, string> = {
  Sedentario: "Dia quase todo sentado, sem treino.",
  LevementeAtivo: "Treino leve de 1 a 3 dias, já contado.",
  ModeramenteAtivo: "Treino de 3 a 5 dias, já contado.",
  MuitoAtivo: "Treino em 6 ou 7 dias, já contado.",
  ExtremamenteAtivo: "Treino diário e trabalho físico, já contados.",
}
const FATORES = (Object.keys(FATOR_LABEL) as FatorAtividade[]).map((f) => ({ valor: f, rotulo: FATOR_LABEL[f], apoio: APOIO_DO_FATOR[f] }))
const DIAS = ORDEM_DIAS.map((d) => ({ valor: d, rotulo: DIA_LETRA[d], nome: DIA_NOME[d] }))
const TEMPOS = TEMPOS_DE_TREINO.map((t) => ({ valor: String(t), rotulo: `${t} min` }))
const NIVEIS = NIVEIS_DE_EXPERIENCIA.map((n) => ({ valor: n, rotulo: NIVEL_LABEL[n] }))
// "Casa sem equipamento" não é oferecida (ADR-0033, decisão 12).
const LOCAIS = (["academia", "casa-halteres"] as const).map((l) => ({ valor: l, rotulo: LOCAL_LABEL[l] }))
const REFEICOES = ["3", "4", "5", "6"].map((n) => ({ valor: n, rotulo: n }))
const SEM_TREINO = [{ valor: "sem", rotulo: "Não vou treinar agora" }] as const
const VARIA = [{ valor: "varia", rotulo: "Varia por dia" }] as const

export interface TelaDoPassoProps {
  rascunho: Rascunho
  erros: ErrosDoPasso
  onChange: (rascunho: Rascunho) => void
}

// O rótulo visível; o grupo já se apresenta ao leitor de tela pela própria legenda.
function Grupo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="onboarding__grupo">
      <span className="k-campo__rotulo" aria-hidden="true">
        {rotulo}
      </span>
      {children}
    </div>
  )
}

// Aparece quando a resposta pede. A região existe sempre, para o anúncio ser certo.
function Nota({ children }: { children: string | null }) {
  return (
    <div aria-live="polite" className="onboarding__regiao">
      {children ? <p className="onboarding__nota">{children}</p> : null}
    </div>
  )
}

const mudarForm = ({ rascunho, onChange }: TelaDoPassoProps) => (campo: keyof FormularioBruto) => (valor: string) =>
  onChange({ ...rascunho, form: { ...rascunho.form, [campo]: valor } })

function Voce(props: TelaDoPassoProps) {
  const { rascunho: { form }, erros } = props
  const mudar = mudarForm(props)
  return (
    <Cartao>
      <Campo rotulo="Nome" autoComplete="name" maxLength={NOME_TAMANHO_MAXIMO} value={form.nome} onChange={(e) => mudar("nome")(e.target.value)} erro={erros.nome} />
      <Grupo rotulo="Sexo">
        <Escolha rotulo="Sexo" opcoes={SEXOS} valor={form.sexo as "F" | "M"} onChange={mudar("sexo")} erro={erros.sexo} colunas={2} />
      </Grupo>
      <Campo rotulo="Idade" inputMode="numeric" value={form.idade} onChange={(e) => mudar("idade")(e.target.value)} erro={erros.idade} />
      <div className="onboarding__dois">
        <Campo rotulo="Peso (kg)" inputMode="decimal" value={form.peso_kg} onChange={(e) => mudar("peso_kg")(e.target.value)} erro={erros.peso_kg} />
        <Campo rotulo="Altura (cm)" inputMode="decimal" value={form.altura_cm} onChange={(e) => mudar("altura_cm")(e.target.value)} erro={erros.altura_cm} />
      </div>
    </Cartao>
  )
}

function Objetivo(props: TelaDoPassoProps) {
  const { rascunho, erros } = props
  const mudar = mudarForm(props)
  return (
    <Cartao>
      <Grupo rotulo="Objetivo">
        <Escolha rotulo="Objetivo" opcoes={OBJETIVOS} valor={rascunho.form.objetivo as ObjetivoDePlano} onChange={mudar("objetivo")} erro={erros.objetivo} colunas={2} />
        <Nota>{avisaCutting(rascunho) ? `Para menores de ${MAIORIDADE} anos, o plano usa Manutenção.` : null}</Nota>
      </Grupo>
      <Grupo rotulo="Nível de atividade">
        <Escolha rotulo="Nível de atividade" opcoes={FATORES} valor={rascunho.form.fator_atividade as FatorAtividade} onChange={mudar("fator_atividade")} erro={erros.fator_atividade} colunas={1} />
      </Grupo>
    </Cartao>
  )
}

function Dias({ rascunho, erros, onChange }: TelaDoPassoProps) {
  return (
    <Cartao>
      <EscolhaMultipla rotulo="Dias de treino" opcoes={DIAS} valores={rascunho.dias} onChange={(d) => onChange(marcarDias(rascunho, d))} erro={erros.dias} colunas={7} className="onboarding__dias" />
      <EscolhaMultipla rotulo="Sem treino" opcoes={SEM_TREINO} valores={rascunho.semTreino ? ["sem"] : []} onChange={(v) => onChange(marcarSemTreino(rascunho, v.length > 0))} colunas={1} />
      <Nota>{rascunho.semTreino ? "O plano sai só com o cardápio." : null}</Nota>
    </Cartao>
  )
}

function Treino({ rascunho, erros, onChange }: TelaDoPassoProps) {
  return (
    <Cartao>
      <Grupo rotulo="Tempo por treino">
        <Escolha rotulo="Tempo por treino" opcoes={TEMPOS} valor={String(rascunho.tempo)} onChange={(t) => onChange({ ...rascunho, tempo: Number(t) as TempoDeTreino })} colunas={4} variante="segmentada" className="onboarding__justa" />
      </Grupo>
      <Grupo rotulo="Experiência">
        <Escolha rotulo="Experiência" opcoes={NIVEIS} valor={rascunho.experiencia} onChange={(experiencia) => onChange({ ...rascunho, experiencia })} erro={erros.experiencia} className="onboarding__justa" />
        <Nota>{avisaAvancado(rascunho) ? `Para menores de ${MAIORIDADE} anos, o plano usa até o nível intermediário.` : null}</Nota>
      </Grupo>
      <Grupo rotulo="Local">
        <Escolha rotulo="Local" opcoes={LOCAIS} valor={rascunho.local as "academia" | "casa-halteres"} onChange={(local) => onChange({ ...rascunho, local })} colunas={2} className="onboarding__justa" />
      </Grupo>
    </Cartao>
  )
}

function Horarios({ rascunho, erros, onChange }: TelaDoPassoProps) {
  const mudar = (parte: Partial<Rascunho>) => onChange({ ...rascunho, ...parte })
  const dias = ORDEM_DIAS.filter((d) => rascunho.dias.includes(d))
  const propostos = horariosPropostos(rascunho)
  const mudarDia = (dia: DiaDaSemana, horario: string) => mudar({ horariosPorDia: { ...rascunho.horariosPorDia, [dia]: horario } })
  return (
    <>
      <Cartao>
        <div className="onboarding__dois">
          <Campo rotulo="Acordar" type="time" value={rascunho.acordar} onChange={(e) => mudar({ acordar: e.target.value })} erro={erros.acordar} />
          <Campo rotulo="Dormir" type="time" value={rascunho.dormir} onChange={(e) => mudar({ dormir: e.target.value })} erro={erros.dormir} />
        </div>
        <Grupo rotulo="Refeições por dia">
          <Escolha rotulo="Refeições por dia" opcoes={REFEICOES} valor={String(rascunho.refeicoes)} onChange={(n) => mudar({ refeicoes: Number(n) as RefeicoesPorDia })} colunas={4} variante="segmentada" />
        </Grupo>
        {dias.length > 0 ? (
          <Grupo rotulo="Horário do treino (opcional)">
            {rascunho.variaPorDia ? (
              <div className="onboarding__dois">
                {dias.map((dia) => (
                  <Campo key={dia} rotulo={DIA_NOME[dia]} type="time" value={horarioDoDia(rascunho, dia)} onChange={(e) => mudarDia(dia, e.target.value)} erro={erros[`treino-${dia}`]} />
                ))}
              </div>
            ) : (
              <Campo rotulo={dias.length > 1 ? "Todos os dias de treino" : DIA_NOME[dias[0]]} type="time" value={rascunho.horarioTreino} onChange={(e) => mudar({ horarioTreino: e.target.value })} erro={erros.horarioTreino} />
            )}
            {dias.length > 1 || rascunho.variaPorDia ? (
              <EscolhaMultipla rotulo="Horário por dia" opcoes={VARIA} valores={rascunho.variaPorDia ? ["varia"] : []} onChange={(v) => onChange(marcarVariaPorDia(rascunho, v.length > 0))} colunas={1} />
            ) : null}
          </Grupo>
        ) : null}
      </Cartao>
      {propostos ? (
        <Cartao titulo="Horários das refeições">
          {propostos.map(({ dias: quando, refeicoes }) => (
            <div key={quando} className="onboarding__proposta">
              {propostos.length > 1 ? <h3 className="onboarding__quando">{quando}</h3> : null}
              <dl className="resumo-rotina">
                {refeicoes.map(({ nome, horario }) => (
                  <div key={nome} className="resumo-rotina__linha">
                    <dt className="resumo-rotina__rotulo">{nome}</dt>
                    <dd className="resumo-rotina__valor onboarding__hora">{horario}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </Cartao>
      ) : null}
    </>
  )
}

const TELAS: Record<Exclude<IdPasso, "revisao">, (props: TelaDoPassoProps) => ReactNode> = {
  voce: Voce, objetivo: Objetivo, dias: Dias, treino: Treino, horarios: Horarios,
}

export function TelaDoPasso({ passo, ...props }: TelaDoPassoProps & { passo: Exclude<IdPasso, "revisao"> }) {
  const Tela = TELAS[passo]
  return <Tela {...props} />
}
