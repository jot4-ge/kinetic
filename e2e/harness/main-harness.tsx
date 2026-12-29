// Entrada do harness de verificação visual — NÃO é a entrada do app.
//
// index.html (produção) carrega /src/main.tsx, que abre o IndexedDB. Este
// arquivo é uma entrada paralela, carregada só por e2e/harness/index.html, e a
// única diferença é de onde vêm os dados: criarAdapterMemoria em vez de
// createIdbAdapter(openDb()). Nenhum banco é aberto aqui.
//
// Usa MemoryRouter, não BrowserRouter: a rota inicial vem de ?rota=/historico,
// então o teste abre qualquer tela direto, sem depender do caminho em que o
// dev server serve este HTML.

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import type { CamadaDePersistencia } from "@/persistencia"
import type { DiaDaSemana } from "@/types"
import "@/styles/theme.css"
import "@/ui/tokens.css"
import "@/ui/tipografia.css"
import "@/styles/header.css"
import "@/styles/esculturas.css"
import "@/styles/perfil-tela.css"
import "@/styles/progresso.css"
import "@/styles/atualizacao-pwa.css"
import "@/styles/shell.css"
import "@/styles/hoje.css"
import "@/styles/semana.css"
import "@/styles/segundo-nivel.css"
import "@/styles/diario.css"
import "@/styles/eras.css"
import "@/styles/calendario-v2.css"
import "@/styles/backup.css"
import "@/styles/rotina-informada.css"
import "@/styles/onboarding.css"
import { PersistenciaProvider } from "@/providers/persistencia"
import App from "@/App"
import { criarAdapterMemoria } from "./adapter-memoria"
import { VoltarDoAparelho } from "./VoltarDoAparelho"
import {
  comRotinaInformada, montarSemente, semExercicios, type CenarioRotina, type CenarioEras, type CenarioExercicio, type CenarioHoje, type CenarioObjetivo,
  type CenarioPesos, type CenarioPlano, type CenarioSemana, type CenarioUso, type TreinoDaRotina,
} from "./semente"

const params = new URLSearchParams(location.search)
const rota = params.get("rota") ?? "/historico"
// ?pesos=vazio|unico|serie|longa — só usado por /progresso (fases 2b e 5);
// omitido, o resto da fixture não muda (equivale a "vazio").
const cenarioPesos = (params.get("pesos") ?? undefined) as CenarioPesos | undefined
// ?hoje=treino|descanso|cumprido — só usado pela tela Hoje (fase 3).
const cenarioHoje = (params.get("hoje") ?? undefined) as CenarioHoje | undefined
// ?semana=atividades — Rotina de treino e Atividades livres (fase 4).
const cenarioSemana = (params.get("semana") ?? undefined) as CenarioSemana | undefined
// ?objetivo=cutting|manutencao — objetivo do Plano ativo (padrão: Bulk).
const cenarioObjetivo = (params.get("objetivo") ?? undefined) as CenarioObjetivo | undefined
// ?uso=primeiro-dia|pausa — primeiro dia de uso; sem Registros nos últimos 14
// dias (fase 5, Progresso).
const cenarioUso = (params.get("uso") ?? undefined) as CenarioUso | undefined
// ?plano=nenhum — Usuario sem Plano nenhum (fase 6a, Perfil).
const cenarioPlano = (params.get("plano") ?? undefined) as CenarioPlano | undefined
// ?eras=2[&dias=N] — duas eras, atividades, pesos e JJ antigo (fase 6b:
// Diário, Eras e Calendário); dias=300 para medir o Diário com jornada longa.
const cenarioEras = (params.get("eras") ?? undefined) as CenarioEras | undefined
const diasDaJornada = params.get("dias") ? Number(params.get("dias")) : undefined
// ?treino=Segunda,Quarta,Sexta — Plano ativo com a divisão de treino pela rotina.
const diasDeTreino = params.get("treino")?.split(",") as DiaDaSemana[] | undefined
// &local=casa-sem-equipamento&nivel=iniciante — só com ?treino=: com quarta e
// quinta, a quarta fica sem exercícios (ADR-0030).
const local = params.get("local") as TreinoDaRotina["local"] | null
const nivel = params.get("nivel") as TreinoDaRotina["experiencia"] | null
const treinoDaRotina = local || nivel
  ? { tempo_min: 60, experiencia: nivel ?? "intermediario", local: local ?? "academia" } as const
  : undefined
const sementeSemRotina = montarSemente(
  cenarioPesos, cenarioHoje, cenarioSemana, cenarioObjetivo, cenarioUso, cenarioPlano, cenarioEras, diasDaJornada, diasDeTreino,
  treinoDaRotina,
)
// ?rotina=igual|dias-e-tempo|restricoes|sem-instantaneo[&horario=fora] — Rotina
// informada no Usuário e no Plano ativo (ADR-0032).
const cenarioRotina = params.get("rotina") as CenarioRotina | null
const sementeCompleta = cenarioRotina
  ? comRotinaInformada(sementeSemRotina, cenarioRotina, cenarioObjetivo, params.get("horario") === "fora")
  : sementeSemRotina
// ?exercicio=ausente|ausente-todos — exercício do Plano que a store não tem.
const cenarioExercicio = params.get("exercicio") as CenarioExercicio | null
const sementeDoCenario = cenarioExercicio ? semExercicios(sementeCompleta, cenarioExercicio) : sementeCompleta
// ?banco=corrompido — o primeiro Registro fica fora do schema (backup,
// ADR-0026: exportar avisa e não entrega o arquivo).
const bancoCorrompido = params.get("banco") === "corrompido"
// ?referencia=quebrada — os 5 Registros mais recentes apontam para um Plano
// que não existe (as telas aguentam; o backup avisa, ADR-0026).
const referenciaQuebrada = params.get("referencia") === "quebrada"
const recentes = new Set([...sementeDoCenario.registros].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5).map((r) => r.id))
const registrosDaSemente = sementeDoCenario.registros.map((r, i) => {
  if (bancoCorrompido && i === 0) return { ...r, agua_consumida_ml: "?" as unknown as number }
  if (referenciaQuebrada && recentes.has(r.id)) return { ...r, plano_id: "plano-que-nao-existe" as typeof r.plano_id }
  return r
})
const persistencia = contarConsultas(criarAdapterMemoria({ ...sementeDoCenario, registros: registrosDaSemente }))

// Conta as chamadas a cada método da persistência (fase 6b: o teste de
// desempenho do Diário confirma que não há uma consulta por dia). Só leitura
// do harness: window.__consultas = { "registros.listarPorPeriodo": 2, … }.
function contarConsultas(camada: CamadaDePersistencia): CamadaDePersistencia {
  const contagem: Record<string, number> = {}
  ;(window as unknown as { __consultas: Record<string, number> }).__consultas = contagem
  const envolver = <T extends object>(nome: string, repo: T): T =>
    new Proxy(repo, {
      get(alvo, chave, receptor) {
        const valor = Reflect.get(alvo, chave, receptor)
        if (typeof valor !== "function") return valor
        return (...args: unknown[]) => {
          const id = `${nome}.${String(chave)}`
          contagem[id] = (contagem[id] ?? 0) + 1
          return valor.apply(alvo, args)
        }
      },
    })
  return Object.fromEntries(
    Object.entries(camada).map(([nome, repo]) => [nome, typeof repo === "object" && repo !== null ? envolver(nome, repo) : repo]),
  ) as unknown as CamadaDePersistencia
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistenciaProvider persistencia={persistencia}>
      <MemoryRouter initialEntries={[rota]}>
        <App />
        <VoltarDoAparelho />
      </MemoryRouter>
    </PersistenciaProvider>
  </StrictMode>,
)

// Sinaliza ao Playwright que a árvore montou — o teste espera por isto em vez
// de dormir um tempo arbitrário.
document.documentElement.dataset.harnessPronto = "sim"
