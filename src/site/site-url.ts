/**
 * Endereço público de um site. Com SITES_ROOT_DOMAIN, cada site vira um
 * subdomínio (`https://<slug>.<domínio>`, E2.3); sem ele, um caminho do front
 * (`<HOST>/<slug>`). Nada disso é gravado no banco [B04].
 */
let baseUrl = 'http://localhost:3000';
let rootDomain: string | undefined;

export function configureSiteUrls(options: {
  baseUrl?: string;
  rootDomain?: string;
}): void {
  if (options.baseUrl) baseUrl = options.baseUrl.replace(/\/+$/, '');
  rootDomain = options.rootDomain?.replace(/^\.+|\/+$/g, '') || undefined;
}

export function siteUrl(slug: string, pageSlug?: string | null): string {
  const root = rootDomain
    ? `https://${slug}.${rootDomain}`
    : `${baseUrl}/${slug}`;
  return pageSlug ? `${root}/${pageSlug}` : root;
}
