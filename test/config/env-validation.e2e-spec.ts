import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { configModuleOptions } from '../../src/config/env.validation';

const validEnv: Record<string, string> = {
  NODE_ENV: 'test',
  MSSQL_HOST: 'localhost',
  MSSQL_PORT: '1433',
  MSSQL_USER: 'sa',
  MSSQL_PASSWORD: 'Str0ng!Passw0rd',
  MSSQL_DB: 'paggie_test',
  JWT_SECRET: 'x'.repeat(48),
  SMTP_HOST: 'smtp.example.com',
  SMTP_USER: 'user@example.com',
  SMTP_PASS: 'secret',
  SITE_HOST: 'http://localhost:3000',
};

describe('ConfigModule com validação de ambiente (integração)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Ambiente isolado: só as variáveis do teste, sem ler o .env do disco.
    process.env = { ...validEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  function compile() {
    return Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ ...configModuleOptions, ignoreEnvFile: true }),
      ],
    }).compile();
  }

  it('sobe com o ambiente completo e expõe valores tipados', async () => {
    const moduleRef = await compile();
    const config = moduleRef.get(ConfigService);

    expect(config.get('MSSQL_PORT')).toBe(1433);
    expect(config.get('APP_PORT')).toBe(3333);
    expect(config.getOrThrow('JWT_SECRET')).toBe(validEnv.JWT_SECRET);
  });

  it('recusa subir sem JWT_SECRET', async () => {
    delete process.env.JWT_SECRET;

    await expect(compile()).rejects.toThrow(/JWT_SECRET/);
  });

  it('recusa subir com JWT_SECRET fraco', async () => {
    process.env.JWT_SECRET = 'segredo';

    await expect(compile()).rejects.toThrow(/JWT_SECRET/);
  });
});
