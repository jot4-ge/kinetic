// Fixtures do harness visual — três eras e seus Registros, em memória.
//
// Os Planos são construídos pelo MOTOR REAL (construirUsuarioEPlano → gerarPlano),
// não escritos à mão: assim as refeições, macros e metas são as que o app
// produziria de verdade, e a densidade que aparece na tela é a densidade real.
// Só a vigência é reescrita, para transformar Planos ativos em arquivados e
// montar uma linha do tempo com passado.
//
// Nada aqui é persistido: o consumidor é o criarAdapterMemoria.

import { construirUsuarioEPlano, ID_USUARIO_LOCAL } from "@/features/onboarding/onboarding-core"
import { BANCO_EXERCICIOS } from "@/banco-opcoes"
import type { RotinaInformada } from "@/banco-opcoes"
import { gerarPlano } from "@/motor-geracao"
import type { EntradaCalculo } from "@/motor-geracao"
import { resolverPerfilDia } from "@/motor-geracao/selecao-refeicoes"
import { diaDaSemanaDeISO, formatarISODate } from "@/utils/data"
import type {
  Usuario, Plano, PlanoAtivo, RegistroDeAderencia, RegistroDePeso, DiaDaSemana,
  RegistroDeRefeicao, ISODate, ISOTimestamp, PlanoId, RegistroId, RegistroPesoId,
  AtividadeLivre, AtividadeLivreId, RotinaDesejada, RotinaDeTreino, TipoAtividadeLivre,
} from "@/types"
import type { DadosSemente } from "./adapter-memoria"

// "Hoje" fixo da fixture — as datas abaixo são relativas a ele, para as
// capturas serem idênticas em qualquer dia em que rodem.
export const HOJE = "2026-07-29" as ISODate

// ─── Datas ──────────────────────────────────────────────────────────────────
// Aritmética de dias sem passar pelo parse UTC de new Date(iso).

function somarDias(iso: ISODate, dias: number): ISODate {
  const [ano, mes, dia] = iso.split("-").map(Number)
  const d = new Date(ano, mes - 1, dia + dias)
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` as ISODate
}

// ─── Planos ─────────────────────────────────────────────────────────────────

function gerarPlanoAtivo(entrada: EntradaCalculo & { nome: string }, id: string, inicio: ISODate): PlanoAtivo {
  const { plano } = construirUsuarioEPlano(entrada, {
    gerarId: () => id,
    // criado_em cravado ao meio-dia local do dia de início: é a chave de
    // ordenação da timeline (historico-core.ordenarPlanosRecentesPrimeiro).
    agora: () => new Date(`${inicio}T12:00:00`),
  })
  return plano
}

// ?treino=Segunda,Quarta,Sexta gera o Plano ATIVO com uma Rotina informada que
// treina nesses dias (ADR-0030): divisão de treino e cardápio saem dela. Omitido,
// o Plano é o do app atual, sem rotina. &local= e &nivel= informam onde e com que
// experiência treina (60 min): com casa-sem-equipamento, um dia pode ficar vazio.
export type TreinoDaRotina = NonNullable<RotinaInformada["treino"]>

function comRotina(
  plano: PlanoAtivo, entrada: EntradaCalculo, dias_treino: readonly DiaDaSemana[], treino?: TreinoDaRotina,
): PlanoAtivo {
  const rotina = { dias_treino, refeicoes_por_dia: 5, acordar: "07:00", dormir: "23:00", ...(treino && { treino }) } as const
  return { ...plano, ...gerarPlano({ ...entrada, rotina }) }
}

function arquivar(plano: PlanoAtivo, fim: ISODate): Plano {
  return { ...plano, vigencia: { status: "arquivado", inicio: plano.vigencia.inicio, fim } }
}

// ─── Registros ──────────────────────────────────────────────────────────────

// Quantas refeições marcar como "Seguiu" para o dia cair no nível pedido.
// Deriva do total previsto no Plano para AQUELE dia da semana, que é o
// denominador que aderencia-core usa — então o nível sai exato, sem chutar
// (os perfis têm 4, 5 ou 6 refeições conforme o dia).
//
//   3 — todas          (proporção exatamente 1)
//   2 — a menor contagem que atinge 2/3 sem chegar a 1
//   1 — uma só         (qualquer progresso acende um ponto)
//   0 — nenhuma        (dia registrado, nenhuma refeição seguida)
function quantasSeguir(previstas: number, nivel: 0 | 1 | 2 | 3): number {
  if (nivel === 3) return previstas
  if (nivel === 0) return 0
  if (nivel === 1) return Math.min(1, previstas)
  const k = Math.ceil((previstas * 2) / 3)
  return k >= previstas ? previstas - 1 : k
}

interface DiaSemente {
  readonly data: ISODate
  readonly nivel: 0 | 1 | 2 | 3
  readonly aguaMl: number
  readonly treino: boolean
  readonly jj: boolean
}

function registroDe(plano: Plano, dia: DiaSemente, seq: number): RegistroDeAderencia {
  const previstas = resolverPerfilDia(plano.perfis_refeicao, diaDaSemanaDeISO(dia.data))?.refeicoes ?? []
  const n = quantasSeguir(previstas.length, dia.nivel)

  const registros_refeicao: RegistroDeRefeicao[] = previstas.slice(0, n).map((r) => ({
    refeicao_id: r.id,
    status: "Seguiu",
    opcao_seguida_id: r.opcoes[0].id,
  }))

  // Checklist: os dois primeiros itens do template marcados, para o dado existir
  // sem virar ruído (a tela de dias não o exibe; o painel do calendário sim).
  const checklist: Record<string, boolean> = {}
  plano.checklist_template.forEach((item, i) => { checklist[item.id] = i < 2 })

  return {
    id: `fixture-reg-${seq}` as RegistroId,
    usuario_id: ID_USUARIO_LOCAL,
    plano_id: plano.id,
    data: dia.data,
    editado_em: null,
    registros_refeicao,
    agua_consumida_ml: dia.aguaMl,
    treino_realizado: dia.treino,
    jj_realizado: dia.jj,
    checklist,
    registros_exercicio: [],
  }
}

// Gera uma sequência de dias a partir de `inicio`, seguindo um padrão de níveis
// que se repete, pulando os `saltos` (dias sem registro — ninguém registra
// todos os dias, e a lista precisa parecer real).
function diasCorridos(
  inicio: ISODate,
  total: number,
  padraoNiveis: readonly (0 | 1 | 2 | 3)[],
  saltos: readonly number[] = [],
): DiaSemente[] {
  const dias: DiaSemente[] = []
  let offset = 0
  while (dias.length < total) {
    if (!saltos.includes(offset)) {
      const i = dias.length
      dias.push({
        data: somarDias(inicio, offset),
        nivel: padraoNiveis[i % padraoNiveis.length],
        aguaMl: [3200, 2800, 2000, 3500, 1500, 3000][i % 6],
        treino: i % 3 !== 2,
        jj: i % 4 === 1,
      })
    }
    offset++
  }
  return dias
}

// ─── Pesos (verificação visual da fase 2b — /progresso) ────────────────────
// Ao contrário do resto da fixture (datado a partir do HOJE fixo acima, para
// capturas reproduzíveis), os pesos usam o dia REAL do momento em que o
// harness carrega: ProgressoPage decide "hoje" via `new Date()` de verdade
// (é o dia em que o Registrar upserta), então um peso "de hoje" só prefills o
// input e cai fora da lista Últimos se a data bater com o relógio real.

// "longa" (fase 5): ~90 dias de pesagens, com falhas, para a média móvel e
// os períodos de 7D a 90D do Progresso novo.
export type CenarioPesos = "vazio" | "unico" | "serie" | "longa"

function pesoRegistro(data: ISODate, peso_kg: number, id: string): RegistroDePeso {
  return {
    id: id as RegistroPesoId,
    usuario_id: ID_USUARIO_LOCAL,
    data,
    peso_kg,
    criado_em: `${data}T08:00:00.000Z` as ISOTimestamp,
    editado_em: null,
  }
}

function montarPesos(cenario: CenarioPesos | undefined): RegistroDePeso[] {
  const hojeReal = formatarISODate(new Date())

  if (cenario === "unico") {
    return [pesoRegistro(hojeReal, 79.4, "fixture-peso-hoje")]
  }

  if (cenario === "serie") {
    const offsets = [-24, -18, -13, -9, -6, -3, -1, 0]
    const pesos = [82.6, 81.9, 81.2, 80.5, 80.1, 79.8, 79.6, 79.4]
    return offsets.map((offset, i) =>
      pesoRegistro(somarDias(hojeReal, offset), pesos[i], `fixture-peso-${i}`),
    )
  }

  if (cenario === "longa") {
    // Tendência de queda de ~3 kg em 92 dias, com o ruído do dia a dia
    // (determinístico) e cerca de um dia em cada quatro sem pesagem.
    const ruido = [0.3, -0.2, 0.1, 0.4, -0.3, 0, 0.2, -0.1, -0.4]
    const pesos: RegistroDePeso[] = []
    for (let i = 0; i <= 92; i++) {
      if (i % 4 === 3 || i % 11 === 5) continue
      const peso = 81.6 - (3 * i) / 92 + ruido[(i * 7) % ruido.length]
      pesos.push(pesoRegistro(somarDias(hojeReal, i - 92), Math.round(peso * 10) / 10, `fixture-peso-${i}`))
    }
    return pesos
  }

  return [] // "vazio" (ou omitido): nenhum peso registrado
}

// ─── Uso (verificação visual da fase 5 — /progresso) ───────────────────────
// ?uso=primeiro-dia: só o Plano ativo, começando hoje, sem Registro algum (o
// primeiro dia de quem acabou o onboarding). ?uso=pausa: a jornada de sempre
// sem os Registros dos últimos 14 dias (um período sem registros). Omitido,
// a fixture não muda.
export type CenarioUso = "primeiro-dia" | "pausa"

// ─── A jornada ──────────────────────────────────────────────────────────────
// Três eras, do começo ao presente. Objetivos diferentes para os cards não
// serem cópias, e comprimentos diferentes para a timeline ter ritmo.

const ERA_1_INICIO = "2026-03-02" as ISODate
const ERA_2_INICIO = "2026-05-11" as ISODate
const ERA_3_INICIO = "2026-07-06" as ISODate

// nome não importa aqui: gerarPlanoAtivo só extrai o Plano — o Usuario da
// fixture (com o nome de verdade) é construído à parte, abaixo.
const entradaCutting: EntradaCalculo & { nome: string } = {
  nome: "Fixture",
  peso_kg: 84, altura_cm: 178, idade: 28, sexo: "M",
  fator_atividade: "ModeramenteAtivo", objetivo: "Cutting",
}
const entradaRecomposicao: EntradaCalculo & { nome: string } = {
  nome: "Fixture",
  peso_kg: 79, altura_cm: 178, idade: 28, sexo: "M",
  fator_atividade: "MuitoAtivo", objetivo: "Recomposicao",
}
const entradaBulk: EntradaCalculo & { nome: string } = {
  nome: "Fixture",
  peso_kg: 76, altura_cm: 178, idade: 28, sexo: "M",
  fator_atividade: "MuitoAtivo", objetivo: "Bulk",
}

// ─── Cenários da tela Hoje (verificação visual da fase 3) ──────────────────
// ?hoje=treino|descanso|cumprido acrescenta Registros relativos ao dia do
// RELÓGIO (o Playwright o fixa com page.clock), sem mexer no resto da jornada:
// sem o parâmetro a fixture é a mesma de sempre (o Histórico conta 18 dias).
//   treino   — os dias desde o último da era até ontem cumpridos (sequência)
//              e hoje com as duas primeiras refeições seguidas e 1,5 L de água;
//   descanso — igual, para um dia sem sessão de treino (o teste escolhe a data);
//   cumprido — hoje com todas as refeições seguidas e o treino feito.

export type CenarioHoje = "treino" | "descanso" | "cumprido"

// ?objetivo=cutting|manutencao troca o objetivo do Plano ATIVO (a era 3) para
// as capturas mostrarem como o Motor fecha a meta em cada objetivo. Omitido, a
// fixture é a de sempre (Bulk). Só muda o Plano ativo; as eras antigas ficam.
export type CenarioObjetivo = "bulk" | "cutting" | "manutencao"

const entradaManutencao: EntradaCalculo & { nome: string } = {
  nome: "Fixture",
  peso_kg: 79, altura_cm: 178, idade: 28, sexo: "M",
  fator_atividade: "MuitoAtivo", objetivo: "Manutencao",
}

function entradaDoObjetivo(c: CenarioObjetivo | undefined): EntradaCalculo & { nome: string } {
  return c === "cutting" ? entradaCutting : c === "manutencao" ? entradaManutencao : entradaBulk
}

function registrosDoCenario(plano: Plano, cenario: CenarioHoje, ultimoDaEra: ISODate, seq: number) {
  const hoje = formatarISODate(new Date())
  const registros: RegistroDeAderencia[] = []
  for (let d = somarDias(ultimoDaEra, 1); d < hoje; d = somarDias(d, 1)) {
    registros.push(registroDe(plano, { data: d, nivel: 3, aguaMl: 3000, treino: true, jj: false }, seq++))
  }
  const base = registroDe(plano, { data: hoje, nivel: 3, aguaMl: 1500, treino: false, jj: false }, seq)
  if (cenario === "cumprido") {
    registros.push({ ...base, agua_consumida_ml: 2750, treino_realizado: true })
  } else {
    registros.push({ ...base, registros_refeicao: base.registros_refeicao.slice(0, 2), treino_realizado: null })
  }
  return registros
}

// ─── Cenário da tela Semana (verificação visual da fase 4) ─────────────────
// ?semana=atividades acrescenta a Rotina de treino (horário e duração de cada
// dia com sessão) e quatro Atividades livres, relativas ao dia do RELÓGIO:
// uma passada (segunda), uma hoje, uma depois de amanhã e uma no domingo
// seguinte (cai nos Próximos dias, fora da semana). Sem o parâmetro: nenhuma
// Rotina e nenhuma Atividade (a Semana "vazia" de quem nunca usou o painel).

export type CenarioSemana = "atividades"

const ROTINA_FIXTURE: RotinaDeTreino = {
  treinos: [
    { dia_da_semana: "Segunda", horario: "18:30", duracao_min: 55 },
    { dia_da_semana: "Terca", horario: "18:30", duracao_min: 60 },
    { dia_da_semana: "Quarta", horario: "18:30", duracao_min: 50 },
    { dia_da_semana: "Quinta", horario: "18:30", duracao_min: 50 },
    { dia_da_semana: "Sabado", horario: "10:00", duracao_min: 60 },
  ],
}

function atividadesDoCenario(): AtividadeLivre[] {
  const hoje = formatarISODate(new Date())
  const a = (n: number, dias: number, atividade: TipoAtividadeLivre, horario: string, duracao_min: number): AtividadeLivre => ({
    id: `fixture-atividade-${n}` as AtividadeLivreId,
    usuario_id: ID_USUARIO_LOCAL,
    data: somarDias(hoje, dias),
    atividade,
    horario,
    duracao_min,
    criado_em: `${hoje}T09:00:00.000Z` as ISOTimestamp,
    editado_em: null,
  })
  return [
    a(1, -2, { tipo: "Corrida" }, "07:00", 30),
    a(2, 0, { tipo: "Outra", nome: "Remo" }, "06:30", 45),
    a(3, 2, { tipo: "Caminhada" }, "07:30", 40),
    a(4, 4, { tipo: "JiuJitsu" }, "10:00", 90),
  ]
}

function usuarioDe(entrada: EntradaCalculo, plano: Plano, cenarioSemana: CenarioSemana | undefined): Usuario {
  return {
    id: ID_USUARIO_LOCAL,
    nome: "Atleta",
    email: "usuario@exemplo.invalid",
    peso_kg: entrada.peso_kg,
    altura_cm: 178,
    idade: 28,
    sexo: "M",
    fator_atividade: entrada.fator_atividade,
    objetivo: entrada.objetivo,
    plano_ativo_id: plano.id as PlanoId,
    criado_em: `${ERA_1_INICIO}T12:00:00.000Z` as ISOTimestamp,
    ...(cenarioSemana === "atividades" ? { rotina_treino: ROTINA_FIXTURE } : {}),
  }
}

// ─── Duas eras (verificação visual da fase 6b — Diário, Eras, Calendário) ──
// ?eras=2: a jornada das imagens de referência, relativa ao dia do RELÓGIO
// (os specs o fixam em 11/12/2026): era 1 Bulk de hoje−158 (6 jul) até o
// arquivamento em hoje−38 (3 nov), era 2 Cutting desde hoje−38. Registros
// quase diários, com níveis variados, uma sequência de 7 dias sem Registro
// (hoje−58 a hoje−52, 14–20 out) e falhas soltas; um Registro antigo com
// jj_realizado = true (hoje−59, 13 out); hoje parcial (3 refeições, 1,8 L).
// Atividades livres (Jiu-jítsu hoje e em hoje−3, Corrida em hoje−25), pesos
// em hoje−38, −20, −9, −5 e −2, e a Rotina de treino (horários de 18:30).
// &dias=N estica a era 1 para a jornada ter N dias (desempenho: ?dias=300).
export type CenarioEras = "2"

function montarDuasEras(totalDias: number): DadosSemente {
  const hoje = formatarISODate(new Date())
  const dias = Math.max(totalDias, 60)
  const inicioEra2 = somarDias(hoje, -38)
  const inicioEra1 = somarDias(hoje, -(dias - 1))
  const plano1 = arquivar(gerarPlanoAtivo(entradaBulk, "fixture-era-1", inicioEra1), inicioEra2)
  const plano2 = gerarPlanoAtivo(entradaCutting, "fixture-era-2", inicioEra2)

  const niveis: readonly (0 | 1 | 2 | 3)[] = [3, 3, 2, 3, 3, 1, 3, 2, 3, 3, 0, 3, 2]
  const semRegistro = new Set([-58, -57, -56, -55, -54, -53, -52, -45, -44, -30, -12])
  const registros: RegistroDeAderencia[] = []
  let seq = 0
  for (let offset = -(dias - 1); offset < 0; offset++) {
    if (semRegistro.has(offset)) continue
    const data = somarDias(hoje, offset)
    const plano = data >= inicioEra2 ? plano2 : plano1
    const i = offset + dias
    registros.push(registroDe(plano, {
      data,
      nivel: niveis[i % niveis.length],
      aguaMl: [2800, 2240, 3000, 1900, 2600][i % 5],
      treino: i % 7 !== 3,
      jj: offset === -59,
    }, seq++))
  }
  const base = registroDe(plano2, { data: hoje, nivel: 3, aguaMl: 1800, treino: false, jj: false }, seq)
  registros.push({ ...base, registros_refeicao: base.registros_refeicao.slice(0, 3), treino_realizado: null })

  const atividade = (n: number, offset: number, a: TipoAtividadeLivre, horario: string, duracao_min: number): AtividadeLivre => ({
    id: `fixture-eras-atividade-${n}` as AtividadeLivreId,
    usuario_id: ID_USUARIO_LOCAL,
    data: somarDias(hoje, offset),
    atividade: a,
    horario,
    duracao_min,
    criado_em: `${somarDias(hoje, offset)}T09:00:00.000Z` as ISOTimestamp,
    editado_em: null,
  })
  const pesos = ([[-38, 79.6], [-20, 79.2], [-9, 79.0], [-5, 78.8], [-2, 78.4]] as const).map(([offset, kg], i) =>
    pesoRegistro(somarDias(hoje, offset), kg, `fixture-eras-peso-${i}`),
  )

  return {
    usuario: { ...usuarioDe(entradaCutting, plano2, "atividades"), criado_em: `${inicioEra1}T12:00:00.000Z` as ISOTimestamp },
    planos: [plano1, plano2],
    registros,
    exercicios: BANCO_EXERCICIOS,
    pesos,
    atividades: [
      atividade(1, 0, { tipo: "JiuJitsu" }, "20:00", 90),
      atividade(2, -3, { tipo: "JiuJitsu" }, "20:00", 60),
      atividade(3, -25, { tipo: "Corrida" }, "07:00", 30),
    ],
  }
}

// ─── Plano (verificação visual da fase 6a — /perfil) ───────────────────────
// ?plano=nenhum: o Usuario existe (nome, peso, altura), mas não há Plano
// nenhum nem Registros — o estado "sem Plano ativo" do Perfil. Omitido, a
// fixture não muda.
export type CenarioPlano = "nenhum"

export function montarSemente(
  cenarioPesos?: CenarioPesos,
  cenarioHoje?: CenarioHoje,
  cenarioSemana?: CenarioSemana,
  cenarioObjetivo?: CenarioObjetivo,
  cenarioUso?: CenarioUso,
  cenarioPlano?: CenarioPlano,
  cenarioEras?: CenarioEras,
  diasDaJornada?: number,
  diasDeTreino?: readonly DiaDaSemana[],
  treinoDaRotina?: TreinoDaRotina,
): DadosSemente {
  if (cenarioEras === "2") return montarDuasEras(diasDaJornada ?? 159)
  const plano1 = arquivar(gerarPlanoAtivo(entradaCutting, "fixture-plano-1", ERA_1_INICIO), ERA_2_INICIO)
  const plano2 = arquivar(gerarPlanoAtivo(entradaRecomposicao, "fixture-plano-2", ERA_2_INICIO), ERA_3_INICIO)
  const entradaAtiva = entradaDoObjetivo(cenarioObjetivo)
  const padrao = gerarPlanoAtivo(entradaAtiva, "fixture-plano-3", ERA_3_INICIO)
  const plano3 = diasDeTreino ? comRotina(padrao, entradaAtiva, diasDeTreino, treinoDaRotina) : padrao

  // Era 1 — começo hesitante: muitos dias parciais, faltas frequentes.
  const dias1 = diasCorridos(ERA_1_INICIO, 31, [1, 2, 1, 0, 2, 1, 2], [3, 9, 10, 17, 24, 25, 31, 38, 45, 52])
  // Era 2 — consolidando: maioria alta, poucos tropeços.
  const dias2 = diasCorridos(ERA_2_INICIO, 42, [3, 2, 3, 3, 2, 1, 3, 2], [6, 13, 20, 27, 34, 41])
  // Era 3 — a era ativa, densa e recente: é a que será aberta na tela de dias.
  const dias3 = diasCorridos(ERA_3_INICIO, 18, [3, 3, 2, 3, 1, 3, 2, 3, 3, 0, 2, 3], [5, 12, 16])

  let seq = 0
  const registros = [
    ...dias1.map((d) => registroDe(plano1, d, seq++)),
    ...dias2.map((d) => registroDe(plano2, d, seq++)),
    ...dias3.map((d) => registroDe(plano3, d, seq++)),
  ]
  if (cenarioHoje) {
    registros.push(...registrosDoCenario(plano3, cenarioHoje, dias3[dias3.length - 1].data, seq))
  }

  if (cenarioUso === "primeiro-dia") {
    const hoje = formatarISODate(new Date())
    const primeiro = gerarPlanoAtivo(entradaAtiva, "fixture-plano-3", hoje)
    return {
      usuario: { ...usuarioDe(entradaAtiva, primeiro, cenarioSemana), criado_em: `${hoje}T12:00:00.000Z` as ISOTimestamp },
      planos: [primeiro],
      registros: [],
      exercicios: BANCO_EXERCICIOS,
      pesos: montarPesos(cenarioPesos),
      atividades: [],
    }
  }
  if (cenarioPlano === "nenhum") {
    return {
      usuario: { ...usuarioDe(entradaAtiva, plano3, cenarioSemana), plano_ativo_id: null },
      planos: [],
      registros: [],
      exercicios: BANCO_EXERCICIOS,
      pesos: montarPesos(cenarioPesos),
      atividades: [],
    }
  }
  if (cenarioUso === "pausa") {
    const limite = somarDias(formatarISODate(new Date()), -13)
    registros.splice(0, registros.length, ...registros.filter((r) => r.data < limite))
  }

  const usuario = usuarioDe(entradaAtiva, plano3, cenarioSemana)

  return {
    usuario,
    planos: [plano1, plano2, plano3],
    registros,
    // O Banco de Opções real, como o IndexedDB semeia: o cartão de treino
    // precisa dos nomes, séries e grupos musculares dos exercícios.
    exercicios: BANCO_EXERCICIOS,
    pesos: montarPesos(cenarioPesos),
    atividades: cenarioSemana === "atividades" ? atividadesDoCenario() : [],
  }
}

// ?rotina=igual|dias-e-tempo|restricoes|sem-instantaneo — o Atleta tem Rotina
// informada (ADR-0032). O Plano ativo saiu da rotina abaixo; "igual" é a mesma no
// Usuário, "dias-e-tempo" e "restricoes" são o que mudou depois, e
// "sem-instantaneo" deixa o Plano do cronograma padrão. &horario=fora põe o treino
// de segunda às 05:00, antes de acordar. Omitido, ninguém tem rotina.
export type CenarioRotina = "igual" | "dias-e-tempo" | "restricoes" | "sem-instantaneo"

const ROTINA_DO_PLANO: RotinaDesejada = {
  dias_treino: ["Segunda", "Quarta", "Sexta"],
  refeicoes_por_dia: 5,
  acordar: "07:00",
  dormir: "23:00",
  refeicoes_livres: [{ dia: "Sabado", refeicao: "almoco" }],
  restricoes: ["lactose"],
  suplementos: { whey: false, creatina: true },
  treino: { tempo_min: 60, experiencia: "intermediario", local: "academia" },
}

const ROTINA_DESEJADA: Record<CenarioRotina, RotinaDesejada> = {
  "igual": ROTINA_DO_PLANO,
  "dias-e-tempo": {
    ...ROTINA_DO_PLANO,
    dias_treino: ["Segunda", "Terca", "Quinta", "Sexta"],
    treino: { tempo_min: 45, experiencia: "intermediario", local: "academia" },
  },
  "restricoes": { ...ROTINA_DO_PLANO, restricoes: ["lactose", "ovo"] },
  "sem-instantaneo": ROTINA_DO_PLANO,
}

export function comRotinaInformada(
  dados: DadosSemente, cenario: CenarioRotina, objetivo?: CenarioObjetivo, horarioFora = false,
): DadosSemente {
  const usuario: Usuario = {
    ...dados.usuario,
    rotina_informada: ROTINA_DESEJADA[cenario],
    ...(horarioFora && { rotina_treino: { treinos: [{ dia_da_semana: "Segunda", horario: "05:00", duracao_min: 60 }] } }),
  }
  if (cenario === "sem-instantaneo") return { ...dados, usuario }
  // Gerado como o app gera: o instantâneo entra no Plano pela mesma função.
  const { plano } = construirUsuarioEPlano(
    entradaDoObjetivo(objetivo),
    { gerarId: () => ID_ERA_ATIVA, agora: () => new Date(`${ERA_3_INICIO}T12:00:00`) },
    dados.usuario,
    ROTINA_DO_PLANO,
  )
  return { ...dados, usuario, planos: dados.planos.map((p) => (p.id === ID_ERA_ATIVA ? plano : p)) }
}

// ?exercicio=ausente|ausente-todos — a store não tem o último exercício do treino
// de hoje, ou nenhum deles (um backup de um app mais novo, ADR-0031). O Plano não
// muda; o mesmo exercício some também dos outros dias em que aparece.
export type CenarioExercicio = "ausente" | "ausente-todos"

export function semExercicios(dados: DadosSemente, cenario: CenarioExercicio): DadosSemente {
  const dia = diaDaSemanaDeISO(formatarISODate(new Date()))
  const ativo = dados.planos.find((p) => p.vigencia.status === "ativo")
  const ids = (ativo?.sessoes_treino.find((s) => s.dia_da_semana === dia)?.slots ?? []).map((s) => s.opcoes[0].exercicio_id)
  const fora = new Set(cenario === "ausente" ? ids.slice(-1) : ids)
  return { ...dados, exercicios: dados.exercicios?.filter((e) => !fora.has(e.id)) }
}

// Ids estáveis, para o teste navegar direto a uma era sem depender de clique.
export const ID_ERA_ATIVA = "fixture-plano-3"
export const ID_ERA_ARQUIVADA = "fixture-plano-1"
