import 'reflect-metadata';
import { config as loadEnv } from 'dotenv';
import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';
import { MIGRATIONS } from '../../migrations';

/**
 * DataSource usado pela CLI do TypeORM (gerar/rodar migrations e seeds).
 * A API usa `buildTypeOrmOptions` (typeorm.config.ts) — as duas compartilham
 * o mesmo conjunto de migrations.
 *
 *   npm run migration:generate -- src/migrations/NomeDaMudanca
 *   npm run migration:run
 */
export function buildDataSourceOptions(
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL não definida (veja .env.example)');
  }
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    ssl: env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
    // .ts com ts-node (dev) ou .js no build (produção).
    entities: [join(__dirname, '..', '..', '**', '*.entity.{ts,js}')],
    migrations: MIGRATIONS,
    migrationsTableName: 'migrations',
  };
}

if (process.env.NODE_ENV !== 'test') loadEnv();

export default new DataSource(buildDataSourceOptions());
