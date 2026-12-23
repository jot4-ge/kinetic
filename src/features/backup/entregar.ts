// Entrega do arquivo de backup no aparelho (ADR-0026). Nada sai do aparelho:
// o arquivo é montado no cliente e entregue ao próprio sistema.
//
// - Aparelho de toque que aceita compartilhar arquivos (o iOS, sobretudo com o
//   PWA instalado, onde o download de Blob abre uma prévia sem saída): o menu de
//   compartilhar ("Salvar em Arquivos", Drive…). Cancelar não é erro.
// - O resto (PC; Android, cujo Chrome costuma recusar JSON no compartilhar):
//   download por <a download> de um Blob.

export type Entrega = "baixado" | "compartilhado" | "cancelado"

const TIPO = "application/json"

export async function entregarArquivo(texto: string, nome: string): Promise<Entrega> {
  const blob = new Blob([texto], { type: TIPO })
  if (podeCompartilhar()) {
    const arquivo = new File([blob], nome, { type: TIPO })
    if (navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo], title: nome })
        return "compartilhado"
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return "cancelado"
        // Outro erro (permissão, gesto expirado): cai no download.
      }
    }
  }
  baixar(blob, nome)
  return "baixado"
}

function podeCompartilhar(): boolean {
  return typeof navigator.share === "function" && typeof File === "function" && window.matchMedia("(pointer: coarse)").matches
}

function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = nome
  a.rel = "noopener"
  a.hidden = true
  document.body.append(a)
  a.click()
  a.remove()
  // O navegador já tomou o arquivo; libera a URL depois do clique.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
