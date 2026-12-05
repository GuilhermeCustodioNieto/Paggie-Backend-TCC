import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { MIGRATIONS } from '../migrations';

/**
 * Conexão com o PostgreSQL a partir das variáveis validadas em env.validation.
 *
 * O schema vem só das migrations (`synchronize: false` em todos os ambientes)
 * [B01]. Em development/test a API aplica as pendentes ao subir; em produção
 * elas rodam antes, no start do container (`npm run migration:run:prod`), para
 * que várias instâncias não disputem a mesma migration.
 */
export function buildTypeOrmOptions(
  config: ConfigService,
): TypeOrmModuleOptions {
  const env = config.get<string>('NODE_ENV') ?? 'development';
  return {
    type: 'postgres',
    url: config.getOrThrow<string>('DATABASE_URL'),
    ssl: config.get<boolean>('DB_SSL') ? { rejectUnauthorized: true } : false,
    autoLoadEntities: true,
    synchronize: false,
    migrations: MIGRATIONS,
    migrationsTableName: 'migrations',
    migrationsRun: env !== 'production',
    // Loga queries lentas (E1.6). 0 desliga.
    maxQueryExecutionTime: config.get<number>('DB_SLOW_QUERY_MS') ?? 500,
  };
}
