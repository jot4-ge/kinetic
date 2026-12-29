// Blocos da edição de um dia — extraídos da HojeTela (fase 4 da remodelagem)
// para a Hoje e /dia/:data comporem a MESMA experiência de registro (ADR-0015:
// "reúso, não duplicação"). Só apresentação: as derivações vêm de painel-core,
// os reducers de hoje-core e a gravação de useEdicaoRegistro, no chamador.
//
// A marcação e as classes (hoje-tela__*) são as da Hoje: o CSS é hoje.css, e a
// Hoje continua visualmente idêntica.

import { useId, useState } from "react"
import {
  BarraProgresso, Botao, Cartao, Copos, Etiqueta, Frontao, Icone, Marcadores, Arco, Seguiu,
  type ValorSeguiu,
} from "@/ui"
import type { AtividadeLivre, Plano, Refeicao, RegistroDeAderencia, StatusDeRefeicao } from "@/types"
import { rotuloDaAtividade } from "@/features/semana/atividade-livre-core"
import { ROTULO_JJ_ANTERIOR } from "./atividades-do-dia-core"
import {
  alternarStatusRefeicao, definirChecklistItem, definirTreino, incrementarAgua, statusDaRefeicao,
} from "./hoje-core"
import {
  ML_POR_COPO, avisoDeAusentes, avisoDeDesvio, consumoDoDia, contarCopos, formatarLitros, kcalRestantes,
  refeicoesSeguidas, rotuloPorcao,
  type ResumoTreino,
} from "./painel-core"

export type Aplicar = (reducer: (r: RegistroDeAderencia) => RegistroDeAderencia) => void

const EXERCICIOS_VISIVEIS = 3


const VALOR_SEGUIU: Record<StatusDeRefeicao, ValorSeguiu> = { Seguiu: "seguiu", NaoSeguiu: "nao" }

function macrosCurtos(refeicao: Refeicao): string | null {
  const m = refeicao.opcoes[0]?.macros
  return m ? `${m.proteina_g}P ${m.carboidrato_g}C ${m.gordura_g}G` : null
}

// Seguiu/Não seguiu de uma refeição: o componente devolve null ao tocar na
// posição ativa, que o reducer trata como "desmarcar" (mesmo status de novo).
export function SeguiuRefeicao({
  refeicao,
  registro,
  aplicar,
}: {
  refeicao: Refeicao
  registro: RegistroDeAderencia
  aplicar: Aplicar
}) {
  const status = statusDaRefeicao(registro, refeicao.id)
  const opcao = refeicao.opcoes[0]
  if (!opcao) return null
  return (
    <Seguiu
      rotulo={refeicao.nome}
      valor={status ? VALOR_SEGUIU[status] : null}
      onChange={(valor) => {
        const alvo: StatusDeRefeicao | null =
          valor === "seguiu" ? "Seguiu" : valor === "nao" ? "NaoSeguiu" : status
        if (alvo) aplicar((r) => alternarStatusRefeicao(r, refeicao.id, alvo, opcao.id))
      }}
    />
  )
}

// Refeição atual cujo horário ainda não chegou é a próxima, não a de agora.
const etiquetaDaAtual = (refeicao: Refeicao, hora: string) => (refeicao.horario <= hora ? "Agora" : "A seguir")

export function CartaoRefeicaoAtual({
  refeicao,
  hora,
  registro,
  aplicar,
}: {
  refeicao: Refeicao
  hora: string
  registro: RegistroDeAderencia
  aplicar: Aplicar
}) {
  const opcao = refeicao.opcoes[0]
  const macros = macrosCurtos(refeicao)
  const porcao = rotuloPorcao(opcao)
  const etiqueta = etiquetaDaAtual(refeicao, hora)
  return (
    <Cartao variante="destaque" sobreposto className="hoje-tela__agora" como="section">
      <div className="hoje-tela__linha">
        <Etiqueta>{etiqueta}</Etiqueta>
        <span className="ui-dado hoje-tela__suave">
          {refeicao.horario}
          {opcao ? ` · ${opcao.macros.kcal} kcal` : ""}
        </span>
      </div>
      <h2 className="hoje-tela__agora-nome">{refeicao.nome}</h2>
      {opcao ? <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">{opcao.descricao}</p> : null}
      {porcao ? <span className="ui-dado hoje-tela__suave">{porcao}</span> : null}
      {macros ? <span className="ui-dado hoje-tela__suave">{macros}</span> : null}
      <SeguiuRefeicao refeicao={refeicao} registro={registro} aplicar={aplicar} />
    </Cartao>
  )
}

export function ItemRefeicao({
  refeicao,
  registro,
  atual,
  hora,
  aplicar,
}: {
  refeicao: Refeicao
  registro: RegistroDeAderencia
  atual: boolean
  hora: string
  aplicar: Aplicar
}) {
  const [aberto, setAberto] = useState(false)
  const idPainel = useId()
  const status = statusDaRefeicao(registro, refeicao.id)
  const opcao = refeicao.opcoes[0]
  const macros = macrosCurtos(refeicao)
  const porcao = rotuloPorcao(opcao)

  return (
    <li className={`hoje-tela__refeicao${atual ? " is-atual" : ""}`}>
      <button
        type="button"
        className="hoje-tela__refeicao-botao"
        aria-expanded={aberto}
        aria-controls={idPainel}
        onClick={() => setAberto((a) => !a)}
      >
        <span className={`hoje-tela__marca${status === "Seguiu" ? " is-feita" : ""}`} aria-hidden="true">
          {status === "Seguiu" ? <Icone nome="check" tamanho={14} /> : null}
        </span>
        <span className="hoje-tela__refeicao-texto">
          <span className="hoje-tela__refeicao-nome">
            {refeicao.nome}
            {status === "Seguiu" ? <span className="visualmente-oculto"> — seguiu</span> : null}
            {status === "NaoSeguiu" ? <Etiqueta tom="neutra">Não seguiu</Etiqueta> : null}
            {atual && status === null ? <Etiqueta>{etiquetaDaAtual(refeicao, hora)}</Etiqueta> : null}
          </span>
          {macros ? <span className="ui-dado hoje-tela__suave">{macros}</span> : null}
        </span>
        <span className="hoje-tela__refeicao-numeros">
          {opcao ? <span className="ui-dado">{opcao.macros.kcal} kcal</span> : null}
          <span className="ui-dado hoje-tela__suave">{refeicao.horario}</span>
        </span>
      </button>
      <div id={idPainel} className="hoje-tela__refeicao-painel" hidden={!aberto}>
        {opcao ? <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">{opcao.descricao}</p> : null}
        {porcao ? <span className="ui-dado hoje-tela__suave">{porcao}</span> : null}
        <SeguiuRefeicao refeicao={refeicao} registro={registro} aplicar={aplicar} />
      </div>
    </li>
  )
}

export function BotaoAlternar({
  feito,
  rotulo,
  onAlternar,
}: {
  feito: boolean
  rotulo: string
  onAlternar: () => void
}) {
  return (
    <Botao variante="secundario" icone={feito ? "check" : undefined} aria-pressed={feito} onClick={onAlternar}>
      {`${rotulo} concluído`}
    </Botao>
  )
}

export function CartaoTreino({
  treino,
  registro,
  aplicar,
}: {
  treino: ResumoTreino
  registro: RegistroDeAderencia
  aplicar: Aplicar
}) {
  const [todos, setTodos] = useState(false)
  const idLista = useId()
  const escondidos = treino.exercicios.length - EXERCICIOS_VISIVEIS
  const visiveis = todos ? treino.exercicios : treino.exercicios.slice(0, EXERCICIOS_VISIVEIS)
  const aviso = avisoDeAusentes(treino)
  // Sessão vazia: nada a listar nem a concluir.
  if (treino.semExercicios) {
    return (
      <Cartao variante="treino" como="article" className="hoje-tela__treino">
        <Etiqueta tom="azul">Treino</Etiqueta>
        <div>
          <h3 className="hoje-tela__treino-nome">Sem exercícios neste dia</h3>
          <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">Seu plano ainda não tem exercícios para este dia.</p>
        </div>
      </Cartao>
    )
  }
  return (
    <Cartao variante="treino" como="article" className="hoje-tela__treino">
      <Etiqueta tom="azul">Treino</Etiqueta>
      <div>
        <h3 className="hoje-tela__treino-nome">{treino.nome || "Treino do dia"}</h3>
        {treino.exercicios.length > 0 ? (
          <span className="ui-dado hoje-tela__suave">
            {treino.totalSeries}{treino.totalSeries === 1 ? " série · " : " séries · "}
            {treino.exercicios.length}{treino.exercicios.length === 1 ? " exercício" : " exercícios"}
          </span>
        ) : null}
      </div>
      {treino.exercicios.length > 0 ? (
        <ul id={idLista} className="hoje-tela__exercicios">
          {visiveis.map((ex) => (
            <li key={ex.id}>
              <span>{ex.nome}</span>
              <span className="ui-dado hoje-tela__suave hoje-tela__prescricao">{ex.prescricao}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {escondidos > 0 ? (
        <Botao variante="fantasma" aria-expanded={todos} aria-controls={idLista} onClick={() => setTodos((t) => !t)}>
          {todos ? "Mostrar menos" : `+ ${escondidos} ${escondidos === 1 ? "exercício" : "exercícios"}`}
        </Botao>
      ) : null}
      {aviso ? <p className="ui-corpo-ui hoje-tela__suave hoje-tela__sem-margem">{aviso}</p> : null}
      <div className="hoje-tela__alternar">
        <BotaoAlternar
          feito={registro.treino_realizado === true}
          rotulo="Treino"
          onAlternar={() => aplicar((r) => definirTreino(r, r.treino_realizado !== true))}
        />
      </div>
    </Cartao>
  )
}

// Atividade livre do dia (ADR-0023): só mostra; tocar abre o painel, onde se
// edita ou remove. Não é Aderência, então não tem botão de concluído.
export function CartaoAtividadeLivre({ atividade, onAbrir }: { atividade: AtividadeLivre; onAbrir: () => void }) {
  const nome = rotuloDaAtividade(atividade.atividade)
  return (
    <Cartao variante="livre" como="article" className="hoje-tela__livre">
      <button type="button" className="hoje-tela__livre-botao" onClick={onAbrir} aria-label={`${nome}, atividade livre às ${atividade.horario}, ${atividade.duracao_min} minutos. Editar`}>
        <span className="hoje-tela__livre-icone" aria-hidden="true">
          <Icone nome="livre" tamanho={20} />
        </span>
        <span className="hoje-tela__livre-texto" aria-hidden="true">
          <span className="hoje-tela__livre-nome">
            {nome} <Etiqueta>Livre</Etiqueta>
          </span>
          <span className="ui-dado hoje-tela__suave">{atividade.duracao_min} min · adicionada por você</span>
        </span>
        <span className="ui-dado" aria-hidden="true">
          {atividade.horario}
        </span>
      </button>
    </Cartao>
  )
}

// Jiu-jítsu de um Registro antigo (jj_realizado = true, ADR-0024): item virtual
// do adaptador atividades-do-dia-core. Só leitura — sem horário, sem duração e
// sem botão: não é Atividade livre, e o dado é do Registro.
export function CartaoJjAnterior() {
  return (
    <Cartao variante="livre" como="article" className="hoje-tela__livre hoje-tela__livre--anterior">
      <div className="hoje-tela__livre-conteudo">
        <span className="hoje-tela__livre-icone" aria-hidden="true">
          <Icone nome="livre" tamanho={20} />
        </span>
        <span className="hoje-tela__livre-texto">
          <span className="hoje-tela__livre-nome">{ROTULO_JJ_ANTERIOR}</span>
        </span>
      </div>
    </Cartao>
  )
}

// Sem sessão no dia: só o aviso. O Jiu-jitsu deixou de ter botão de concluído
// (ADR-0023): registra-se como Atividade livre, que aparece em "O dia".
// jj_realizado continua no schema e nada mais o grava; Registros antigos com
// true aparecem em /dia/:data (CartaoJjAnterior), no Calendário e no Histórico.
export function CartaoSemSessao({ ehHoje = true }: { ehHoje?: boolean }) {
  return (
    <Cartao como="article" className="hoje-tela__jj">
      <span className="ui-corpo-ui">{ehHoje ? "Sem treino de musculação hoje." : "Sem treino de musculação neste dia."}</span>
    </Cartao>
  )
}

// "Como está o dia": kcal restantes, água (com os botões), refeições e macros.
export function ResumoDoDia({
  plano,
  refeicoes,
  registro,
  aplicar,
}: {
  plano: Plano
  refeicoes: readonly Refeicao[]
  registro: RegistroDeAderencia
  aplicar: Aplicar
}) {
  const consumo = consumoDoDia(refeicoes, registro)
  const { restantes, acima } = kcalRestantes(plano.meta_calorica_diaria, consumo.kcal)
  const aguaMl = registro.agua_consumida_ml ?? 0
  const copos = contarCopos(aguaMl, plano.meta_agua_diaria_ml)
  const seguidas = refeicoesSeguidas(refeicoes, registro)
  const aviso = avisoDeDesvio(refeicoes, plano.meta_calorica_diaria)
  return (
    <Cartao como="div" className="hoje-tela__resumo">
      <div className="hoje-tela__resumo-topo">
        <div className="hoje-tela__arco">
          <Arco
            valor={consumo.kcal / plano.meta_calorica_diaria}
            numero={restantes}
            legenda="kcal restantes"
            rotulo="Calorias do dia"
            tamanho={128}
          />
          {acima ? <Etiqueta tom="neutra">Acima da meta</Etiqueta> : null}
        </div>
        <div className="hoje-tela__pilares">
          <div className="hoje-tela__pilar">
            <div className="hoje-tela__linha">
              <span className="ui-corpo-ui hoje-tela__suave">Água</span>
              <span className="ui-dado">
                <span>{formatarLitros(aguaMl)}</span>{" "}
                <span className="hoje-tela__suave">/ {formatarLitros(plano.meta_agua_diaria_ml)}</span>
              </span>
            </div>
            <Copos cheios={copos.cheios} total={copos.total} />
          </div>
          <div className="hoje-tela__pilar">
            <div className="hoje-tela__linha">
              <span className="ui-corpo-ui hoje-tela__suave">Refeições</span>
              <span className="ui-dado">
                {seguidas} <span className="hoje-tela__suave">/ {refeicoes.length}</span>
              </span>
            </div>
            <Marcadores feitos={seguidas} total={refeicoes.length} />
          </div>
        </div>
      </div>
      <div className="hoje-tela__agua-botoes">
        <Botao
          variante="secundario"
          aria-label={`Remover ${ML_POR_COPO} ml de água`}
          disabled={aguaMl <= 0}
          onClick={() => aplicar((r) => incrementarAgua(r, -ML_POR_COPO))}
        >
          −{ML_POR_COPO} ml
        </Botao>
        <Botao
          variante="secundario"
          icone="gota"
          aria-label={`Adicionar ${ML_POR_COPO} ml de água`}
          onClick={() => aplicar((r) => incrementarAgua(r, ML_POR_COPO))}
        >
          +{ML_POR_COPO} ml
        </Botao>
      </div>
      <div className="hoje-tela__macros">
        <BarraProgresso rotulo="Prot." valor={consumo.proteina_g} max={plano.meta_proteina_diaria_g} unidade="g" />
        <BarraProgresso rotulo="Carb." valor={consumo.carboidrato_g} max={plano.meta_carboidrato_diaria_g} unidade="g" />
        <BarraProgresso rotulo="Gord." valor={consumo.gordura_g} max={plano.meta_gordura_diaria_g} unidade="g" />
      </div>
      {aviso ? <p className="ui-meta hoje-tela__suave hoje-tela__sem-margem">{aviso}</p> : null}
    </Cartao>
  )
}

export function ChecklistDoDia({ plano, registro, aplicar }: { plano: Plano; registro: RegistroDeAderencia; aplicar: Aplicar }) {
  if (plano.checklist_template.length === 0) return null
  return (
    <section aria-labelledby="hoje-checklist-titulo">
      <Frontao nivel="secao" como="h2">
        <span id="hoje-checklist-titulo">Checklist</span>
      </Frontao>
      <Cartao como="div" className="hoje-tela__checklist">
        {plano.checklist_template.map((item) => (
          <label key={item.id} className="hoje-tela__check">
            <input
              type="checkbox"
              checked={registro.checklist[item.id] === true}
              onChange={(e) => {
                const marcado = e.target.checked
                aplicar((r) => definirChecklistItem(r, item.id, marcado))
              }}
            />
            <span className="ui-corpo-ui">{item.descricao}</span>
          </label>
        ))}
      </Cartao>
    </section>
  )
}
