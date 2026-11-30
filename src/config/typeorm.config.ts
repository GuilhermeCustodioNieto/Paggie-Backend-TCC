import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/** Conexão com o PostgreSQL a partir das variáveis validadas em env.validation. */
export function buildTypeOrmOptions(
  config: ConfigService,
): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    url: config.getOrThrow<string>('DATABASE_URL'),
    ssl: config.get<boolean>('DB_SSL') ? { rejectUnauthorized: true } : false,
    autoLoadEntities: true,
    // TODO(E1.1): migrations e `synchronize: false` fora de development [B01]
    synchronize: true,
  };
}
