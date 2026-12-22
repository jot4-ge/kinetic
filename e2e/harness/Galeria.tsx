// Página de visualização dos componentes de src/ui (ADR-0022, fase 2b). Só
// existe no dev server: o build parte do index.html da raiz. Dados fictícios.

import { useState, type ReactNode } from "react"
import {
  Anel, Arco, BarraProgresso, Botao, Campo, Cartao, Colunas, Copos, DiasSemana, Escolha, Etiqueta,
  Frontao, GraficoLinha, Hero, Icone, LinhaDia, LinhaNavegacao, Marca, Marcadores, MarcoLinhaDoTempo, Medalha, Metrica, Navegacao, Numero, Painel, Seguiu,
  Simbolo, type IconeNome, type ValorSeguiu,
} from "@/ui"

const ICONES: IconeNome[] = [
  "hoje", "calendario", "gota", "halter", "lista", "check",
  "progresso", "perfil", "lua", "livre", "adicionar", "fechar", "voltar", "seta", "peso",
]

const DIAS = [
  { id: "dom", letra: "D", nome: "Domingo" },
  { id: "seg", letra: "S", nome: "Segunda-feira", destacado: true },
  { id: "ter", letra: "T", nome: "Terça-feira", destacado: true },
  { id: "qua", letra: "Q", nome: "Quarta-feira" },
  { id: "qui", letra: "Q", nome: "Quinta-feira", destacado: true },
  { id: "sex", letra: "S", nome: "Sexta-feira" },
  { id: "sab", letra: "S", nome: "Sábado" },
]

const ESPORTES = [
  { valor: "jj", rotulo: "Jiu-jítsu" },
  { valor: "corrida", rotulo: "Corrida" },
  { valor: "caminhada", rotulo: "Caminhada" },
  { valor: "futebol", rotulo: "Futebol" },
  { valor: "natacao", rotulo: "Natação" },
  { valor: "outra", rotulo: "Outra" },
] as const

const PERIODOS = [
  { valor: "7D", rotulo: "7D" },
  { valor: "30D", rotulo: "30D" },
  { valor: "90D", rotulo: "90D" },
  { valor: "1A", rotulo: "1A" },
] as const

// 30 dias de pesagens fictícias e a média dos 7 dias anteriores a cada uma.
const PESOS = Array.from({ length: 30 }, (_, i) => ({ x: i, y: 79.2 - i * 0.03 + ((i * 7) % 5) * 0.12 - 0.24 }))
const MEDIA = PESOS.map((_, i) => {
  const janela = PESOS.slice(Math.max(0, i - 6), i + 1)
  return { x: i, y: janela.reduce((s, p) => s + p.y, 0) / janela.length }
})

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
  const [periodo, setPeriodo] = useState<string | null>("30D")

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
          <Hero
            eyebrow="12 nov – 11 dez"
            titulo="Progresso"
            subtitulo="−0,6 kg em 30 dias"
            extra={<Escolha rotulo="Período (no Hero)" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} colunas={4} variante="segmentada" />}
          />
        </Secao>

        <Secao nome="GraficoLinha">
          <GraficoLinha
            pontos={PESOS}
            linha={MEDIA}
            dominioX={[0, 29]}
            rotulosX={[{ x: 0, texto: "12 nov" }, { x: 10, texto: "22 nov" }, { x: 20, texto: "2 dez" }, { x: 29, texto: "11 dez" }]}
            descricao="Peso, média móvel: 78,4 kg; −0,6 kg em 30 dias"
          />
          <GraficoLinha
            pontos={PESOS}
            linha={MEDIA}
            dominioX={[0, 29]}
            meta={{ valor: 77, rotulo: "meta 77,0" }}
            rotulosX={[{ x: 0, texto: "12 nov" }, { x: 29, texto: "11 dez" }]}
            descricao="Com meta tracejada"
            altura={180}
          />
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
          <div className="galeria__linha">
            <Anel numero={9} refeicoes={1} treino={true} agua={0.8} />
            <Anel numero={10} refeicoes={0.5} treino={false} agua={0.25} />
            <Anel numero={11} refeicoes={0.83} agua={1} />
            <Anel numero={12} agua={0.6} />
            <Anel numero={13} refeicoes={0} treino={false} agua={0} hoje />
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
          <div className="galeria__linha">
            <Medalha glifo="coluna" rotulo="Coluna (Perfil)" tamanho={70} />
            <Medalha glifo="coluna" rotulo="Coluna, 50px" />
            <Medalha glifo="coluna" rotulo="Bloqueada" conquistada={false} />
          </div>
        </Secao>

        <Secao nome="LinhaNavegacao">
          <ul className="galeria__lista">
            <li>
              <LinhaNavegacao href="#eras" titulo="Eras" apoio="3 planos · desde 2 mar" icone="lista" onSelect={() => {}} />
            </li>
            <li>
              <LinhaNavegacao href="#calendario" titulo="Calendário" apoio="Visão do mês" icone="calendario" onSelect={() => {}} />
            </li>
          </ul>
        </Secao>

        <Secao nome="DiasSemana">
          <DiasSemana rotulo="Dias de treino" dias={DIAS} rotuloDestaque="dia de treino" />
          <DiasSemana
            rotulo="Dias de treino, tocáveis"
            dias={DIAS}
            rotuloDestaque="dia de treino"
            rotuloAcao="editar horário"
            onSelect={() => {}}
          />
        </Secao>

        <Secao nome="LinhaDia">
          <ul className="galeria__lista galeria__lista--larga">
            <li>
              <LinhaDia
                href="#hoje"
                onSelect={() => {}}
                anel={<Anel numero={11} refeicoes={0.6} treino={false} agua={0.5} hoje />}
                rotuloAnel="Dia 11, hoje: refeições 3 de 5, treino pendente, água 50%"
                titulo="Sex 11 dez"
                etiqueta={<Etiqueta tom="ouro">Hoje</Etiqueta>}
                valor="em andamento"
                valorDestaque
                detalhe="Refeições 3 de 5 · Treino · Peito às 18:30"
                marcas={<Marca tom="ouro" icone="livre">Jiu-jítsu · 20:00 · 90 min</Marca>}
              />
            </li>
            <li>
              <LinhaDia
                href="#dia-9"
                onSelect={() => {}}
                anel={<Anel numero={9} refeicoes={1} treino agua={0.8} />}
                rotuloAnel="Dia 9: refeições 5 de 5, treino feito, água 80%"
                titulo="Qua 9 dez"
                valor="100%"
                valorDestaque
                detalhe="Refeições 5 de 5 · Treino · Peito feito"
                marcas={<Marca icone="peso">78,4 kg</Marca>}
              />
            </li>
            <li>
              <LinhaDia
                href="#dia-13"
                onSelect={() => {}}
                anel={<Anel numero={13} refeicoes={0.8} treino agua={0.6} />}
                rotuloAnel="Dia 13: refeições 4 de 5, treino feito, água 60%"
                titulo="Ter 13 out"
                valor="80%"
                valorDestaque
                detalhe="Refeições 4 de 5 · Treino feito"
                marcas={<Marca tracejada>Jiu-jítsu · registro anterior</Marca>}
              />
            </li>
            <li>
              <LinhaDia
                anel={<Anel numero={20} refeicoes={0} agua={0} />}
                rotuloAnel="De 14 a 20 de outubro: sem registros"
                titulo="14–20 out"
                detalhe="sem registros, 7 dias"
              />
            </li>
          </ul>
        </Secao>

        <Secao nome="Marca">
          <div className="galeria__linha">
            <Marca tom="ouro" icone="livre">Jiu-jítsu · 20:00 · 60 min</Marca>
            <Marca icone="peso">79,6 kg</Marca>
            <Marca tracejada>Jiu-jítsu · registro anterior</Marca>
          </div>
        </Secao>

        <Secao nome="MarcoLinhaDoTempo">
          <ol className="galeria__marcos">
            <MarcoLinhaDoTempo atual>
              <Cartao variante="destaque" titulo="Era 2 · Cutting">desde 3 nov · 39 dias</Cartao>
            </MarcoLinhaDoTempo>
            <MarcoLinhaDoTempo>
              <Cartao titulo="Era 1 · Bulk">6 jul – 2 nov · 120 dias</Cartao>
            </MarcoLinhaDoTempo>
          </ol>
        </Secao>

        <Secao nome="Escolha">
          <Escolha rotulo="Tipo de atividade" opcoes={ESPORTES} valor={esporte} onChange={setEsporte} />
          <Escolha rotulo="Tipo, com erro" opcoes={ESPORTES} valor={null} erro="Escolha o tipo de atividade." />
          <Escolha rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} colunas={4} variante="segmentada" />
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
