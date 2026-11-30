import { ConfigService } from '@nestjs/config';
import { buildTypeOrmOptions } from './typeorm.config';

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

  it('falha se DATABASE_URL não estiver definida', () => {
    expect(() => buildTypeOrmOptions(config({}))).toThrow('DATABASE_URL');
  });
});
