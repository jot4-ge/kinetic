// Página de visualização dos componentes de src/ui (ADR-0022, fase 2b). Só
// existe no dev server: o build parte do index.html da raiz. Dados fictícios.

import { useState, type ReactNode } from "react"
import {
  Anel, Arco, BarraProgresso, Botao, Campo, Cartao, Colunas, Copos, Escolha, Etiqueta,
  Frontao, Hero, Icone, Marcadores, Medalha, Metrica, Navegacao, Numero, Painel, Seguiu,
  Simbolo, type IconeNome, type ValorSeguiu,
} from "@/ui"

const ICONES: IconeNome[] = [
  "hoje", "calendario", "gota", "halter", "lista", "check",
  "progresso", "perfil", "lua", "livre", "adicionar", "fechar", "voltar",
]

const ESPORTES = [
  { valor: "jj", rotulo: "Jiu-jítsu" },
  { valor: "corrida", rotulo: "Corrida" },
  { valor: "caminhada", rotulo: "Caminhada" },
  { valor: "futebol", rotulo: "Futebol" },
  { valor: "natacao", rotulo: "Natação" },
  { valor: "outra", rotulo: "Outra" },
] as const

const COLUNAS = [
  { valor: 62, rotulo: "S1" },
  { valor: 90, rotulo: "S2" },
  { valor: 78, rotulo: "S3", selecionado: true },
  { valor: 96, rotulo: "S4" },
  { valor: 54, rotulo: "S5", atual: true },
]

function Secao({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <section className="galeria__secao" data-componente={nome}>
      <p className="galeria__nome">{nome}</p>
      {children}
    </section>
  )
}

function temaEscuro(): boolean {
  const manual = document.documentElement.dataset.theme
  return manual ? manual === "dark" : matchMedia("(prefers-color-scheme: dark)").matches
}

export function Galeria() {
  const [ativo, setAtivo] = useState("hoje")
  const [peso, setPeso] = useState(80)
  const [controlado, setControlado] = useState<ValorSeguiu>("seguiu")
  const [esporte, setEsporte] = useState<string | null>("jj")
  const [painelAberto, setPainelAberto] = useState(false)

  return (
    <main className="galeria">
      <div className="galeria__barra">
        <Frontao>Componentes</Frontao>
        <Botao
          variante="secundario"
          onClick={() => {
            document.documentElement.dataset.theme = temaEscuro() ? "light" : "dark"
          }}
        >
          Alternar tema
        </Botao>
      </div>

      <div className="galeria__grade">
        <Secao nome="Hero">
          <Hero estado="treino" eyebrow="Quarta · Treino" titulo="Atleta" subtitulo="6 refeições previstas" />
          <Cartao sobreposto titulo="Sobreposto" className="galeria__sobre">
            <Metrica rotulo="Meta" valor={2400} unidade="kcal" destaque />
          </Cartao>
          <Hero estado="descanso" eyebrow="Sábado · Descanso" titulo="Recuperar" />
          <Hero estado="cumprido" eyebrow="Dia cumprido" titulo="Completo" />
          <Hero compacto eyebrow="Quarta" titulo="Atleta" acao={<Botao variante="fantasma" icone="adicionar" rotulo="Adicionar" />} />
        </Secao>

        <Secao nome="Simbolo">
          <div className="galeria__linha">
            <Simbolo rotulo="Kinetic" />
            <Simbolo tamanho={64} />
          </div>
        </Secao>

        <Secao nome="Icone">
          <div className="galeria__linha">
            {ICONES.map((nome) => (
              <Icone key={nome} nome={nome} rotulo={nome} />
            ))}
          </div>
        </Secao>

        <Secao nome="Frontao">
          <Frontao como="div">Nível tela</Frontao>
          <Frontao nivel="secao">Nível seção</Frontao>
        </Secao>

        <Secao nome="Etiqueta">
          <div className="galeria__linha">
            <Etiqueta>Ouro</Etiqueta>
            <Etiqueta tom="azul">Azul</Etiqueta>
            <Etiqueta tom="neutra">Neutra</Etiqueta>
          </div>
        </Secao>

        <Secao nome="Cartao">
          <Cartao titulo="Padrão">Frango, arroz e salada</Cartao>
          <Cartao variante="destaque" titulo="Destaque">Meta do dia</Cartao>
          <Cartao variante="treino" titulo="Treino">Treino A</Cartao>
          <Cartao variante="livre" titulo="Livre">Caminhada</Cartao>
        </Secao>

        <Secao nome="Botao">
          <Botao grande icone="check">Registrar refeição</Botao>
          <div className="galeria__linha">
            <Botao>Primário</Botao>
            <Botao variante="secundario">Secundário</Botao>
            <Botao variante="fantasma">Fantasma</Botao>
            <Botao disabled>Desativado</Botao>
            <Botao variante="secundario" icone="adicionar" rotulo="Adicionar" />
          </div>
        </Secao>

        <Secao nome="Campo">
          <Campo rotulo="Nome" defaultValue="Atleta" />
          <Campo rotulo="Altura" dica="Em centímetros" inputMode="numeric" />
          <Campo rotulo="Peso" erro="Informe o peso" />
        </Secao>

        <Secao nome="Metrica">
          <div className="galeria__linha">
            <Metrica rotulo="Meta" valor={2400} unidade="kcal" destaque />
            <Metrica rotulo="Proteína" valor={160} unidade="g" nota="por dia" />
          </div>
        </Secao>

        <Secao nome="Seguiu">
          <div className="galeria__linha">
            <Seguiu rotulo="Café da manhã" />
            <Seguiu rotulo="Almoço" valor={controlado} onChange={setControlado} />
            <Seguiu rotulo="Jantar" valor="nao" />
          </div>
        </Secao>

        <Secao nome="Numero">
          <Numero rotulo="Peso" valor={peso} unidade="kg" onMenos={() => setPeso(peso - 1)} onMais={() => setPeso(peso + 1)} />
        </Secao>

        <Secao nome="Navegacao">
          <Navegacao ativo={ativo} onSelect={setAtivo} />
          <Navegacao ativo={ativo} onSelect={setAtivo} modo="lateral" />
        </Secao>

        <Secao nome="BarraProgresso">
          <BarraProgresso rotulo="Proteína" valor={96} max={160} unidade="g" />
          <BarraProgresso rotulo="Água" valor={1800} max={3000} unidade="ml" cor="var(--pilar-agua)" />
          <BarraProgresso rotulo="Treinos" valor={4} max={4} cor="var(--pilar-treino)" />
        </Secao>

        <Secao nome="Anel">
          <div className="galeria__linha">
            <Anel numero={1} refeicoes={true} treino={true} agua={true} />
            <Anel numero={2} refeicoes="parcial" treino={false} agua={true} />
            <Anel numero={3} refeicoes={true} agua="parcial" />
            <Anel numero={4} refeicoes={true} />
            <Anel numero={5} refeicoes="parcial" />
            <Anel numero={6} refeicoes={false} treino={false} agua={false} hoje />
            <Anel numero={7} refeicoes={true} treino="parcial" agua={false} selecionado />
            <Anel numero={8} refeicoes={true} treino={true} agua="parcial" hoje selecionado tamanho={64} />
          </div>
          <div className="galeria__linha galeria__legenda">
            <span><i style={{ background: "var(--pilar-refeicoes)" }} />Refeições</span>
            <span><i style={{ background: "var(--pilar-treino)" }} />Treino</span>
            <span><i style={{ background: "var(--pilar-agua)" }} />Água</span>
          </div>
        </Secao>

        <Secao nome="Arco">
          <div className="galeria__linha">
            <Arco valor={0} numero={0} legenda="kcal" rotulo="Calorias" />
            <Arco valor={0.6} ritmo={0.75} numero={1440} legenda="de 2400 kcal" rotulo="Calorias" />
            <Arco valor={1} concluido rotulo="Água" />
          </div>
        </Secao>

        <Secao nome="Colunas">
          <Colunas dados={COLUNAS} />
        </Secao>

        <Secao nome="Copos">
          <Copos cheios={0} />
          <Copos cheios={6} />
          <Copos cheios={11} />
        </Secao>

        <Secao nome="Marcadores">
          <Marcadores feitos={0} />
          <Marcadores feitos={3} />
          <Marcadores feitos={6} total={6} />
        </Secao>

        <Secao nome="Medalha">
          <div className="galeria__linha">
            <Medalha glifo="colunas" rotulo="Constância" detalhe="7 dias" />
            <Medalha glifo="recorde" rotulo="Recorde" detalhe="Supino" />
            <Medalha glifo="30" rotulo="Um mês" />
            <Medalha glifo="90" rotulo="Três meses" conquistada={false} />
          </div>
        </Secao>

        <Secao nome="Escolha">
          <Escolha rotulo="Tipo de atividade" opcoes={ESPORTES} valor={esporte} onChange={setEsporte} />
          <Escolha rotulo="Tipo, com erro" opcoes={ESPORTES} valor={null} erro="Escolha o tipo de atividade." />
        </Secao>

        <Secao nome="Painel">
          <Botao variante="secundario" onClick={() => setPainelAberto(true)}>
            Abrir painel
          </Botao>
          <Painel aberto={painelAberto} onFechar={() => setPainelAberto(false)} titulo="Adicionar atividade">
            <Escolha rotulo="Tipo de atividade" opcoes={ESPORTES} valor={esporte} onChange={setEsporte} />
            <Campo rotulo="Hora" type="time" defaultValue="10:00" />
            <Botao grande onClick={() => setPainelAberto(false)}>
              Adicionar à semana
            </Botao>
          </Painel>
        </Secao>
      </div>
    </main>
  )
}
