/** Escapa `%`, `_` e `\` para usar texto do usuário dentro de um LIKE/ILIKE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
