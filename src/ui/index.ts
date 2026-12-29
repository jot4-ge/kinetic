// Camada src/ui — componentes do Design System (ADR-0022, fase 2b).
//
// Divergências da implementação de referência, para levar de volta ao DS:
// - Anel com uma só meta: círculo completo (o arco de 360° não desenhava).
// - 11px → 12px fora da etiqueta: Colunas (meta, rótulo), Arco (legenda), Anel
//   (número), Medalha (detalhe).
// - Anel de hoje: número em 500, não 700.
// - Seguiu: botões de 44px (eram 40).
// - Colunas: a selecionada ganhou estilo (ouro-tint, raio sm).
// - Acessibilidade: aria-label das Colunas diz os valores; o do Anel diz "hoje"
//   e "selecionado"; Medalha bloqueada tem "bloqueada" para leitor de tela;
//   BarraProgresso sem rótulo se chama "Progresso" (e max <= 0 vale 0%); o do
//   Arco diz também o número e a legenda do centro.
// - Colunas: linha de meta no topo real de uma coluna nesse valor (o
//   deslocamento fixo de 34px a deixava alta).
// - Navegacao: safe area por --safe-bottom; href real por item (clique simples
//   vai para onSelect, clique com modificador segue o link) e rodapé na lateral
//   (fase 3).
// - Colunas: valor null é coluna vazia, dita "sem dado" (fase 3).
// - Hero: eyebrow em caixa alta (condição dos 11px no brand §5); altura vem de
//   --hero-altura e --hero-altura-compacta.
// - Tipos: Campo e Botao aceitam os atributos nativos; Botao só com ícone exige
//   rotulo; todos aceitam className.
// - Fase 4 (Semana): dois componentes novos, fora da lista original do DS —
//   Painel (bottom sheet no celular, diálogo no PC; <dialog> nativo, foco preso,
//   Esc e toque fora fecham) e Escolha (chips de seleção única, rádios nativos).
//   O DS não desenha o Painel no PC: centralizado, 480px, é decisão nossa.
//   Icone ganhou "fechar" (o × do Painel) e "voltar" (Hero de /dia/:data).
// - Fase 5 (Progresso): GraficoLinha, componente novo fora da lista do DS
//   (pontos, linha com área, meta tracejada opcional; SVG no tamanho real do
//   contêiner). Anel aceita fração em [0, 1] além de cumprido/parcial/pendente,
//   e o texto alternativo diz o percentual. Escolha ganhou a variante
//   "segmentada" (seletor de período). Hero ganhou o encaixe "extra", no pé à
//   direita (seletor de período no PC).
// - Fase 6a (Perfil): dois componentes novos, fora da lista do DS —
//   LinhaNavegacao (ícone, título, apoio e seta; link real com onSelect, como a
//   Navegacao) e DiasSemana (sete chips, destaque em azul egeu com texto para
//   leitor de tela; destacados viram botões com onSelect). Medalha ganhou o
//   glifo "coluna" (coluna clássica, a do desenho do Perfil); Icone ganhou
//   "seta".
// - Fase 6b (Diário, Eras, Calendário): três componentes novos, fora da lista
//   do DS — LinhaDia (anel com nome acessível próprio, data, etiqueta, valor,
//   detalhe e marcas; link de linha inteira com onSelect), Marca (chip de
//   informação, não é botão; variante tracejada para dado de leitura) e
//   MarcoLinhaDoTempo (ponto e fio de uma <ol> de Eras). Hero.eyebrow aceita
//   um nó (a trilha "Perfil › Diário" com link, no PC); Icone ganhou "peso".
// - Rotina informada (ADR-0032): EscolhaMultipla, componente novo fora da lista do
//   DS. São os chips da Escolha com caixas de seleção nativas, para marcar mais de
//   um (dias, o que evitar, suplementos).
// - Onboarding por passos (ADR-0033): Passo, componente novo fora da lista do DS — a
//   moldura de um passo (símbolo, progresso, título, Voltar e Continuar). BarraProgresso
//   aceita `texto` no lugar dos números; as opções da Escolha, uma linha de apoio;
//   EscolhaMultipla, `erro`.

export { Anel, type AnelProps } from "./Anel/Anel"
export type { EstadoAnel } from "./Anel/anel-core"
export { Arco, type ArcoProps } from "./Arco/Arco"
export { BarraProgresso, type BarraProgressoProps } from "./BarraProgresso/BarraProgresso"
export { Botao, type BotaoProps } from "./Botao/Botao"
export { Campo, type CampoProps } from "./Campo/Campo"
export { Cartao, type CartaoProps } from "./Cartao/Cartao"
export { Colunas, type ColunasProps } from "./Colunas/Colunas"
export type { DadoColuna } from "./Colunas/colunas-core"
export { Copos, type CoposProps } from "./Copos/Copos"
export { DiasSemana, type DiaSemanaChip, type DiasSemanaProps } from "./DiasSemana/DiasSemana"
export { Etiqueta, type EtiquetaProps } from "./Etiqueta/Etiqueta"
export { Frontao, type FrontaoProps } from "./Frontao/Frontao"
export { GraficoLinha, type GraficoLinhaProps } from "./GraficoLinha/GraficoLinha"
export type { PontoXY } from "./GraficoLinha/grafico-core"
export { Hero, type HeroProps } from "./Hero/Hero"
export type { EstadoHero } from "./Hero/HeroArte"
export { Icone, type IconeNome, type IconeProps } from "./Icone/Icone"
export { LinhaDia, type LinhaDiaProps } from "./LinhaDia/LinhaDia"
export { LinhaNavegacao, type LinhaNavegacaoProps } from "./LinhaNavegacao/LinhaNavegacao"
export { Marca, type MarcaProps } from "./Marca/Marca"
export { Marcadores, type MarcadoresProps } from "./Marcadores/Marcadores"
export { MarcoLinhaDoTempo, type MarcoLinhaDoTempoProps } from "./MarcoLinhaDoTempo/MarcoLinhaDoTempo"
export { Medalha, type MedalhaProps } from "./Medalha/Medalha"
export { Metrica, type MetricaProps } from "./Metrica/Metrica"
export { Navegacao, type ItemNavegacao, type NavegacaoProps } from "./Navegacao/Navegacao"
export { Numero, type NumeroProps } from "./Numero/Numero"
export { Painel, type PainelProps } from "./Painel/Painel"
export { Escolha, type EscolhaProps, type OpcaoEscolha } from "./Escolha/Escolha"
export { EscolhaMultipla, type EscolhaMultiplaProps, type OpcaoEscolhaMultipla } from "./EscolhaMultipla/EscolhaMultipla"
export { Passo, type PassoProps } from "./Passo/Passo"
export { Seguiu, type SeguiuProps, type ValorSeguiu } from "./Seguiu/Seguiu"
export { Simbolo, type SimboloProps } from "./Simbolo/Simbolo"
