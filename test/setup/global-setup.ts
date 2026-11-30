import { DataSource } from 'typeorm';
import { testEnv } from './env';

/**
 * Roda uma vez antes de todas as suítes de integração: recria o banco de
 * teste do zero. O schema é criado pela própria API ao subir.
 * TODO(E1.1): trocar por `migration:run` quando houver migrations.
 */
export default async function globalSetup(): Promise<void> {
  const database = testEnv.MSSQL_DB;
  if (!/^[A-Za-z0-9_]+$/.test(database) || !database.includes('test')) {
    throw new Error(
      `Banco de teste inválido: "${database}". O nome deve conter "test".`,
    );
  }

  const master = new DataSource({
    type: 'mssql',
    host: testEnv.MSSQL_HOST,
    port: Number(testEnv.MSSQL_PORT),
    username: testEnv.MSSQL_USER,
    password: testEnv.MSSQL_PASSWORD,
    database: 'master',
    options: { encrypt: true, trustServerCertificate: true },
  });

  try {
    await master.initialize();
  } catch (error) {
    throw new Error(
      `SQL Server de teste indisponível em ${testEnv.MSSQL_HOST}:${testEnv.MSSQL_PORT}. ` +
        `Rode "npm run test:infra:up". Erro: ${(error as Error).message}`,
    );
  }

  try {
    // O nome foi validado acima (só [A-Za-z0-9_]); DDL não aceita parâmetro.
    await master.query(`
      IF DB_ID('${database}') IS NOT NULL
      BEGIN
        ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
        DROP DATABASE [${database}];
      END;
      CREATE DATABASE [${database}];
    `);
  } finally {
    await master.destroy();
  }
}
