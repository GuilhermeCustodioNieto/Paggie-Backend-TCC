/**
 * Variáveis de ambiente dos testes de integração. Carregado antes de cada
 * suíte (setupFiles) e pelo globalSetup. Valores apontam para os containers
 * de `docker-compose.test.yml`; o CI pode sobrescrever via ambiente.
 * Não são segredos: só existem no container efêmero de teste.
 */
export const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  APP_PORT: '3333', // não usado: supertest sobe o servidor em porta efêmera
  MSSQL_HOST: process.env.TEST_MSSQL_HOST ?? 'localhost',
  MSSQL_PORT: process.env.TEST_MSSQL_PORT ?? '14333',
  MSSQL_USER: process.env.TEST_MSSQL_USER ?? 'sa',
  MSSQL_PASSWORD: process.env.TEST_MSSQL_PASSWORD ?? 'Paggie_Test_123!',
  MSSQL_DB: process.env.TEST_MSSQL_DB ?? 'paggie_test',
  REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://localhost:16379',
  JWT_SECRET: 'test-jwt-secret-com-pelo-menos-32-caracteres',
  SMTP_HOST: 'smtp.test.invalid',
  SMTP_PORT: '587',
  SMTP_USER: 'no-reply@paggie.test',
  SMTP_PASS: 'unused',
  MAIL_FROM: 'Paggie <no-reply@paggie.test>',
  SITE_HOST: 'http://localhost:3000',
  HOST: 'http://localhost:3000',
};

export function applyTestEnv(): void {
  Object.assign(process.env, testEnv);
}

applyTestEnv();
