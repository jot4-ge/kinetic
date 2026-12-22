// Versão do app, injetada no build (vite.config.ts, define __APP_VERSION__, a
// partir do package.json). Um só ponto de leitura, para o resto do código não
// depender da constante global.
export const VERSAO_APP: string = __APP_VERSION__
