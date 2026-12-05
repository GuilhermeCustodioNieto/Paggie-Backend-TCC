import { DataSource } from 'typeorm';
import { testEnv } from './env';

/**
 * Roda uma vez antes de todas as suítes de integração: recria o banco de
 * teste do zero. O schema vem das migrations, aplicadas pela própria API ao
 * subir (`migrationsRun` fora de produção) — o mesmo caminho do deploy.
 */
export default async function globalSetup(): Promise<void> {
  const url = new URL(testEnv.DATABASE_URL);
  const database = url.pathname.replace(/^\//, '');
  if (!/^[A-Za-z0-9_]+$/.test(database) || !database.includes('test')) {
    throw new Error(
      `Banco de teste inválido: "${database}". O nome deve conter "test".`,
    );
  }

  // Conecta no banco administrativo "postgres" para poder recriar o de teste.
  url.pathname = '/postgres';
  const admin = new DataSource({ type: 'postgres', url: url.toString() });

  try {
    await admin.initialize();
  } catch (error) {
    throw new Error(
      `PostgreSQL de teste indisponível em ${url.host}. ` +
        `Rode "npm run test:infra:up". Erro: ${(error as Error).message}`,
    );
  }

  try {
    // O nome foi validado acima (só [A-Za-z0-9_]); DDL não aceita parâmetro.
    await admin.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.destroy();
  }
}
