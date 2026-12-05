/**
 * Chaves padronizadas: `paggie:v1:<grupo>:g<geração>:<partes>`.
 *
 * Invalidar um grupo inteiro (ex.: tudo de um site) = trocar a geração do
 * grupo; as chaves antigas deixam de ser lidas e expiram pelo TTL. Funciona
 * em qualquer store (Redis ou memória) sem SCAN/KEYS. Subir o `v1` invalida
 * tudo quando o formato do valor mudar.
 */
export const CACHE_PREFIX = 'paggie:v1';

export const CacheGroups = {
  /** Render público de um site (todas as páginas). */
  site: (siteId: string) => `site:${siteId}`,
  /** slug → id dos sites (troca de slug, remoção). */
  siteSlugs: () => 'site-slugs',
  /** Vitrine, busca e listagem de sites publicados. */
  storefront: () => 'storefront',
  /** Produtos de um negócio (listagem e detalhe). */
  businessProducts: (businessId: string) => `products:${businessId}`,
  /** Detalhe de um produto (com avaliações). */
  product: (productId: string) => `product:${productId}`,
  categories: () => 'categories',
  plans: () => 'plans',
  paggieReviews: () => 'paggie-reviews',
  adminStats: () => 'admin-stats',
} as const;

const SAFE_PART = /^[\w.,:=-]{1,200}$/;

/** Parte de chave: valores livres (filtros) viram JSON estável. */
export function keyPart(value: unknown): string {
  if (typeof value === 'string' && SAFE_PART.test(value)) return value;
  return JSON.stringify(value, Object.keys((value as object) ?? {}).sort());
}

export const generationKey = (group: string) => `${CACHE_PREFIX}:gen:${group}`;

export const valueKey = (group: string, generation: string, parts: unknown[]) =>
  [`${CACHE_PREFIX}:${group}:g${generation}`, ...parts.map(keyPart)].join(':');
