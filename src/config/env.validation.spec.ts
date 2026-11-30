import { buildConfigModuleOptions, validateEnv } from './env.validation';

const validEnv = {
  NODE_ENV: 'development',
  APP_PORT: '3333',
  MSSQL_HOST: 'localhost',
  MSSQL_PORT: '1433',
  MSSQL_USER: 'sa',
  MSSQL_PASSWORD: 'Str0ng!Passw0rd',
  MSSQL_DB: 'paggie',
  JWT_SECRET: 'a'.repeat(32),
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '587',
  SMTP_USER: 'user@example.com',
  SMTP_PASS: 'secret',
  SITE_HOST: 'http://localhost:3000',
  HOST: 'http://localhost:3000',
};

function without(key: string): Record<string, unknown> {
  const env: Record<string, unknown> = { ...validEnv };
  delete env[key];
  return env;
}

describe('validateEnv', () => {
  it('aceita uma configuração completa e converte portas para número', () => {
    const env = validateEnv(validEnv);

    expect(env.APP_PORT).toBe(3333);
    expect(env.MSSQL_PORT).toBe(1433);
    expect(env.SMTP_PORT).toBe(587);
    expect(env.JWT_SECRET).toBe(validEnv.JWT_SECRET);
  });

  it.each([
    'JWT_SECRET',
    'MSSQL_HOST',
    'MSSQL_USER',
    'MSSQL_PASSWORD',
    'MSSQL_DB',
    'SMTP_HOST',
    'SMTP_USER',
    'SMTP_PASS',
    'SITE_HOST',
  ])('falha quando %s não está definida', (key) => {
    expect(() => validateEnv(without(key))).toThrow(key);
  });

  it('falha quando JWT_SECRET tem menos de 32 caracteres', () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'curto' })).toThrow(
      'JWT_SECRET',
    );
  });

  it('falha quando uma porta não é numérica', () => {
    expect(() => validateEnv({ ...validEnv, MSSQL_PORT: 'abc' })).toThrow(
      'MSSQL_PORT',
    );
  });

  it('falha quando NODE_ENV tem valor desconhecido', () => {
    expect(() => validateEnv({ ...validEnv, NODE_ENV: 'staging' })).toThrow(
      'NODE_ENV',
    );
  });

  it('usa valores padrão para variáveis opcionais', () => {
    const env = validateEnv(without('APP_PORT'));

    expect(env.APP_PORT).toBe(3333);
    expect(env.NODE_ENV).toBe('development');
  });

  it('não expõe valores secretos na mensagem de erro', () => {
    const secret = 'valor-super-secreto';
    let message = '';
    try {
      validateEnv({ ...validEnv, JWT_SECRET: secret });
    } catch (e) {
      message = (e as Error).message;
    }

    expect(message).toContain('JWT_SECRET');
    expect(message).not.toContain(secret);
  });

  it('não exige credenciais do Mercado Pago (PaymentsModule ainda não está ativo)', () => {
    const env = validateEnv(validEnv);

    expect(env.MP_ACCESS_TOKEN).toBeUndefined();
  });
});

describe('buildConfigModuleOptions', () => {
  it('ignora o arquivo .env quando NODE_ENV=test', () => {
    expect(buildConfigModuleOptions('test').ignoreEnvFile).toBe(true);
  });

  it.each(['development', 'production'])(
    'lê o arquivo .env quando NODE_ENV=%s',
    (nodeEnv) => {
      expect(buildConfigModuleOptions(nodeEnv).ignoreEnvFile).toBe(false);
    },
  );

  it('usa process.env.NODE_ENV por padrão', () => {
    const original = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      expect(buildConfigModuleOptions().ignoreEnvFile).toBe(false);
      process.env.NODE_ENV = 'test';
      expect(buildConfigModuleOptions().ignoreEnvFile).toBe(true);
    } finally {
      process.env.NODE_ENV = original;
    }
  });

  it('sempre valida e é global', () => {
    const options = buildConfigModuleOptions('production');

    expect(options.validate).toBe(validateEnv);
    expect(options.isGlobal).toBe(true);
  });
});
