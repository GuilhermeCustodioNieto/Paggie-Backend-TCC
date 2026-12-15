/**
 * API para os testes E2E (Playwright) do front: banco `paggie_e2e_test`
 * recriado do zero, e-mails no Mailpit e o primeiro admin criado no boot.
 * Requer `npm run test:infra:up`. Uso: `npm run e2e:server`.
 */
const port = process.env.E2E_API_PORT ?? '3334';
const front = process.env.E2E_FRONT_URL ?? 'http://localhost:3100';

process.env.TEST_DATABASE_URL ??=
  'postgres://paggie:paggie_test@localhost:15432/paggie_e2e_test';

async function main(): Promise<void> {
  // Importado depois de TEST_DATABASE_URL: env.ts lê a variável ao carregar.
  // require (não import()): roda como CommonJS via ts-node.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { testEnv } = require('./setup/env') as typeof import('./setup/env');
  Object.assign(process.env, testEnv, {
    APP_PORT: port,
    SMTP_HOST: process.env.E2E_SMTP_HOST ?? 'localhost',
    SMTP_PORT: process.env.E2E_SMTP_PORT ?? '11025',
    SMTP_SECURE: 'false',
    SITE_HOST: front,
    HOST: front,
    API_PUBLIC_URL: `http://localhost:${port}`,
    CORS_ORIGINS: front,
    ADMIN_NAME: 'Admin E2E',
    ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL ?? 'admin@e2e.paggie.test',
    ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? 'AdminE2E123!',
  });

  const setup =
    require('./setup/global-setup') as typeof import('./setup/global-setup');
  await setup.default();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('../src/main');
}

void main();
