/**
 * API para os testes E2E (Playwright) do front: banco `paggie_e2e_test`
 * recriado do zero, e-mails no Mailpit e o primeiro admin criado no boot.
 * Requer `npm run test:infra:up`. Uso: `npm run e2e:server`.
 *
 * Usa require() para carregar módulos só depois de ajustar process.env.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const port = process.env.E2E_API_PORT ?? '3334';
const front = process.env.E2E_FRONT_URL ?? 'http://localhost:3100';

process.env.TEST_DATABASE_URL ??=
  'postgres://paggie:paggie_test@localhost:15432/paggie_e2e_test';

/** O banco é recriado; o cache de antes apontaria para ids que não existem. */
async function flushCache(url: string | undefined): Promise<void> {
  const { createRedisClient } =
    require('../src/cache/redis') as typeof import('../src/cache/redis');
  const redis = createRedisClient(url);
  if (!redis) return;
  for (let i = 0; !redis.isReady && i < 30; i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!redis.isReady)
    throw new Error(
      'Redis de teste indisponível: rode "npm run test:infra:up".',
    );
  await redis.flushDb();
  await redis.quit();
}

async function main(): Promise<void> {
  // Importado depois de TEST_DATABASE_URL: env.ts lê a variável ao carregar.
  // require (não import()): roda como CommonJS via ts-node.
  const { testEnv } = require('./setup/env') as typeof import('./setup/env');
  Object.assign(process.env, testEnv, {
    APP_PORT: port,
    // Banco 1 do Redis: separado do Jest (banco 0), limpo a cada início.
    REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://localhost:16379/1',
    SMTP_HOST: process.env.E2E_SMTP_HOST ?? 'localhost',
    SMTP_PORT: process.env.E2E_SMTP_PORT ?? '11025',
    SMTP_SECURE: 'false',
    SITE_HOST: front,
    HOST: front,
    API_PUBLIC_URL: `http://localhost:${port}`,
    CORS_ORIGINS: front,
    // Revalidação sob demanda do Next (mesmo segredo no playwright.config).
    FRONT_REVALIDATE_URL: `${front}/api/revalidate`,
    REVALIDATE_SECRET:
      process.env.E2E_REVALIDATE_SECRET ?? 'e2e-revalidate-secret-0123456789',
    ADMIN_NAME: 'Admin E2E',
    ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL ?? 'admin@e2e.paggie.test',
    ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? 'AdminE2E123!',
  });

  const setup =
    require('./setup/global-setup') as typeof import('./setup/global-setup');
  await setup.default();
  await flushCache(process.env.REDIS_URL);
  require('../src/main');
}

void main();
