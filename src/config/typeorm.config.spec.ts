import { ConfigService } from '@nestjs/config';
import { buildTypeOrmOptions } from './typeorm.config';
import { MIGRATIONS } from '../migrations';

const config = (values: Record<string, unknown>) =>
  ({
    getOrThrow: (key: string) => {
      if (values[key] === undefined) throw new Error(`faltou ${key}`);
      return values[key];
    },
    get: (key: string) => values[key],
  }) as unknown as ConfigService;

const url = 'postgres://paggie:senha@localhost:5432/paggie';

describe('buildTypeOrmOptions', () => {
  it('conecta no PostgreSQL pela DATABASE_URL', () => {
    const options = buildTypeOrmOptions(config({ DATABASE_URL: url }));

    expect(options).toMatchObject({
      type: 'postgres',
      url,
      autoLoadEntities: true,
    });
  });

  it('sem TLS por padrão (banco local)', () => {
    const options = buildTypeOrmOptions(config({ DATABASE_URL: url }));

    expect(options).toMatchObject({ ssl: false });
  });

  it('com DB_SSL=true exige TLS validando o certificado', () => {
    const options = buildTypeOrmOptions(
      config({ DATABASE_URL: url, DB_SSL: true }),
    );

    expect(options).toMatchObject({ ssl: { rejectUnauthorized: true } });
  });

  it('schema só por migrations: synchronize desligado [B01]', () => {
    const options = buildTypeOrmOptions(config({ DATABASE_URL: url }));

    expect(options).toMatchObject({ synchronize: false });
    expect(options.migrations).toEqual(MIGRATIONS);
    expect(MIGRATIONS.length).toBeGreaterThan(0);
  });

  it.each([
    ['development', true],
    ['test', true],
    ['production', false],
  ])(
    'em %s, migrationsRun=%s (produção roda no start do container)',
    (env, run) => {
      const options = buildTypeOrmOptions(
        config({ DATABASE_URL: url, NODE_ENV: env }),
      );

      expect(options).toMatchObject({ migrationsRun: run });
    },
  );

  it('loga queries lentas (padrão 500 ms, configurável)', () => {
    expect(buildTypeOrmOptions(config({ DATABASE_URL: url }))).toMatchObject({
      maxQueryExecutionTime: 500,
    });
    expect(
      buildTypeOrmOptions(config({ DATABASE_URL: url, DB_SLOW_QUERY_MS: 50 })),
    ).toMatchObject({ maxQueryExecutionTime: 50 });
  });

  it('falha se DATABASE_URL não estiver definida', () => {
    expect(() => buildTypeOrmOptions(config({}))).toThrow('DATABASE_URL');
  });
});
