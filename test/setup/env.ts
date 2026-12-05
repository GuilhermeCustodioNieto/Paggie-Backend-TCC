/**
 * Variáveis de ambiente dos testes de integração. Carregado antes de cada
 * suíte (setupFiles) e pelo globalSetup. Valores apontam para os containers
 * de `docker-compose.test.yml`; o CI pode sobrescrever via ambiente.
 * Não são segredos: só existem no container efêmero de teste.
 */
export const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  APP_PORT: '3333', // não usado: supertest sobe o servidor em porta efêmera
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ??
    'postgres://paggie:paggie_test@localhost:15432/paggie_test',
  DB_SSL: 'false',
  REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://localhost:16379',
  JWT_SECRET: 'test-jwt-secret-com-pelo-menos-32-caracteres',
  THROTTLE_ENABLED: 'false',
  SMTP_HOST: 'smtp.test.invalid',
  SMTP_PORT: '587',
  SMTP_USER: 'no-reply@paggie.test',
  SMTP_PASS: 'unused',
  MAIL_FROM: 'Paggie <no-reply@paggie.test>',
  SITE_HOST: 'http://localhost:3000',
  HOST: 'http://localhost:3000',
  API_PUBLIC_URL: 'http://localhost:3333',
  MP_ACCESS_TOKEN: 'TEST-token-falso',
  MP_WEBHOOK_SECRET: 'segredo-do-webhook-de-teste',
};

export function applyTestEnv(): void {
  Object.assign(process.env, testEnv);
}

applyTestEnv();
