/**
 * Slugs dos sites: viram o caminho (`paggie.app/<slug>`) e o subdomínio
 * (`<slug>.paggie.app`), então seguem as regras de rótulo DNS [B04, F06].
 */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
export const SLUG_MAX_LENGTH = 63;

/**
 * Rotas do front e nomes de infraestrutura que um negócio não pode usar —
 * senão o site ficaria inacessível ou sequestraria uma página da Paggie.
 */
export const RESERVED_SLUGS = new Set([
  // rotas do app (src/app)
  'about',
  'admin',
  'api',
  'cart',
  'checkout',
  'dashboard',
  'finished-order',
  'home',
  'login',
  'login-admin',
  'payment',
  'profile',
  'purchase-history',
  'reset-password',
  'seller-register',
  'site-policy',
  'update-password',
  'view-product',
  'web-builder',
  'sitemap',
  'sitemap.xml',
  'robots',
  'robots.txt',
  'favicon',
  'favicon.ico',
  '_next',
  'static',
  'public',
  'files',
  'assets',
  // infraestrutura e marca
  'www',
  'app',
  'mail',
  'email',
  'smtp',
  'ftp',
  'cdn',
  'img',
  'images',
  'status',
  'docs',
  'blog',
  'help',
  'ajuda',
  'suporte',
  'support',
  'paggie',
  'somnium',
  'root',
  'test',
  'dev',
  'staging',
]);

/** "Café da Maria!" → "cafe-da-maria". */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

/** Motivo de recusa de um slug escolhido pelo vendedor (null = válido). */
export function slugProblem(slug: string): string | null {
  if (!SLUG_PATTERN.test(slug)) {
    return 'Use de 1 a 63 letras minúsculas, números e hífens (sem hífen no início ou no fim)';
  }
  if (isReservedSlug(slug)) return 'Este endereço é reservado';
  return null;
}

/**
 * Primeiro slug livre a partir do nome: "loja", "loja-2", "loja-3"…
 * Nomes vazios ou reservados ganham sufixo também.
 */
export async function uniqueSlug(
  name: string,
  isTaken: (slug: string) => Promise<boolean>,
  fallback = 'site',
): Promise<string> {
  const base = slugify(name) || fallback;
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? '' : `-${n}`;
    const candidate = `${base.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/, '')}${suffix}`;
    if (n === 1 && isReservedSlug(candidate)) continue;
    if (!(await isTaken(candidate))) return candidate;
  }
}
