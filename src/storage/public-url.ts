/**
 * Base pública dos arquivos (CDN/bucket). Configurada uma vez no boot pelo
 * StorageModule; as entidades a usam em `@AfterLoad` para expor `...Url` sem
 * depender de injeção.
 */
let baseUrl = '/api/files';

export function setPublicBaseUrl(url: string): void {
  baseUrl = url.replace(/\/+$/, '');
}

/** URL pública de uma chave do storage (null se não houver imagem). */
export function publicUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  return `${baseUrl}/${key}`;
}
