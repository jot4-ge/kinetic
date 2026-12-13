// Junta nomes de classe, ignorando os vazios.
export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ")
}
