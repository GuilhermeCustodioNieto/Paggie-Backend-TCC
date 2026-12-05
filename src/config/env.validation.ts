import 'reflect-metadata';
import { ConfigModuleOptions } from '@nestjs/config';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

/**
 * Variáveis de ambiente exigidas pela API. A aplicação não sobe se alguma
 * obrigatória faltar ou for inválida (ver `.env.example`).
 */
export class EnvironmentVariables {
  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  APP_PORT: number = 3333;

  /** Porta injetada pelo provedor (Render, Railway...); tem prioridade. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  /**
   * Saltos de proxy confiáveis (Render/Vercel = 1). Necessário para o rate
   * limit ver o IP real do cliente.
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY?: number;

  /** Swagger em /api-docs (padrão: ligado fora de produção). */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  SWAGGER_ENABLED?: boolean;

  // Banco de dados (PostgreSQL)
  /** postgres://usuario:senha@host:porta/banco — formato padrão dos provedores. */
  @IsString()
  @Matches(/^postgres(ql)?:\/\/\S+$/)
  DATABASE_URL: string;

  /** Exige TLS na conexão (provedores gerenciados). Padrão: false. */
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  DB_SSL: boolean = false;

  /** Queries acima deste tempo (ms) são logadas como lentas. 0 desliga. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  DB_SLOW_QUERY_MS: number = 500;

  // Autenticação
  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  /** Validade do access token (padrão 1h) e do refresh (padrão 7d) [S18]. */
  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsString()
  JWT_REFRESH_EXPIRES_IN?: string;

  /** Primeiro administrador, criado no boot se ainda não houver nenhum [S03]. */
  @IsOptional()
  @IsString()
  ADMIN_NAME?: string;

  @IsOptional()
  @IsString()
  ADMIN_EMAIL?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  ADMIN_PASSWORD?: string;

  /** Origens do front liberadas no CORS, separadas por vírgula [S16]. */
  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  /** `false` desliga o rate limit (só para testes). */
  @IsOptional()
  @IsIn(['true', 'false'])
  THROTTLE_ENABLED?: string;

  // E-mail
  @IsString()
  @IsNotEmpty()
  SMTP_HOST: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT: number = 587;

  @IsString()
  @IsNotEmpty()
  SMTP_USER: string;

  @IsString()
  @IsNotEmpty()
  SMTP_PASS: string;

  @IsOptional()
  @IsString()
  MAIL_FROM?: string;

  // URLs públicas
  /** Base dos links enviados por e-mail (front-end). */
  @IsString()
  @IsNotEmpty()
  SITE_HOST: string;

  /** Base da URL dos sites dos negócios. */
  @IsOptional()
  @IsString()
  HOST?: string;

  /**
   * Domínio raiz dos sites em subdomínio (ex.: paggie.app → cafe.paggie.app).
   * Vazio = sites em `<HOST>/<slug>` (E2.3).
   */
  @IsOptional()
  @IsString()
  SITES_ROOT_DOMAIN?: string;

  // Storage de imagens (S3 compatível: AWS S3, Cloudflare R2, MinIO) [B12].
  // Sem STORAGE_BUCKET, fora de produção, as imagens ficam em memória.
  @IsOptional()
  @IsString()
  STORAGE_BUCKET?: string;

  @IsOptional()
  @IsString()
  STORAGE_REGION?: string;

  /** Endpoint S3 (R2/MinIO). Vazio = AWS. */
  @IsOptional()
  @IsString()
  STORAGE_ENDPOINT?: string;

  @ValidateIf((env: EnvironmentVariables) => Boolean(env.STORAGE_BUCKET))
  @IsString()
  @IsNotEmpty()
  STORAGE_ACCESS_KEY_ID?: string;

  @ValidateIf((env: EnvironmentVariables) => Boolean(env.STORAGE_BUCKET))
  @IsString()
  @IsNotEmpty()
  STORAGE_SECRET_ACCESS_KEY?: string;

  /** Base pública dos arquivos (CDN ou URL pública do bucket). */
  @ValidateIf((env: EnvironmentVariables) => Boolean(env.STORAGE_BUCKET))
  @IsString()
  @IsNotEmpty()
  STORAGE_PUBLIC_URL?: string;

  /** true para MinIO (bucket no caminho da URL). */
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  STORAGE_FORCE_PATH_STYLE?: boolean;

  /**
   * Revalidação ISR do front (E2.2): rota do Next que recebe as tags a
   * regenerar e o segredo compartilhado. Opcionais, mas só juntas.
   */
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  FRONT_REVALIDATE_URL?: string;

  @ValidateIf((env: EnvironmentVariables) => Boolean(env.FRONT_REVALIDATE_URL))
  @IsString()
  @MinLength(16)
  REVALIDATE_SECRET?: string;

  /** Redis (cache e rate limit). Vazio = memória do processo. */
  @IsOptional()
  @Matches(/^rediss?:\/\/\S+$/)
  REDIS_URL?: string;

  /** false desliga o cache (medições de baseline, diagnóstico). */
  @IsOptional()
  @IsIn(['true', 'false'])
  CACHE_ENABLED?: string;

  /** TTL padrão do cache, em segundos. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  CACHE_TTL_SECONDS?: number;

  /** URL pública da API (sem /api), usada no webhook do Mercado Pago. */
  @IsOptional()
  @IsString()
  API_PUBLIC_URL?: string;

  // Pagamentos (Mercado Pago Checkout Pro). Sem token, o pagamento online fica
  // indisponível (503) e o checkout segue só pelo WhatsApp.
  @IsOptional()
  @IsString()
  MP_ACCESS_TOKEN?: string;

  @IsOptional()
  @IsString()
  MP_PUBLIC_KEY?: string;

  /** Segredo da assinatura do webhook (painel do Mercado Pago → Webhooks). */
  @ValidateIf((env: EnvironmentVariables) => Boolean(env.MP_ACCESS_TOKEN))
  @IsString()
  @IsNotEmpty({
    message: 'MP_WEBHOOK_SECRET é obrigatório com MP_ACCESS_TOKEN',
  })
  MP_WEBHOOK_SECRET?: string;
}

/**
 * Função usada em `ConfigModule.forRoot({ validate })`.
 * A mensagem de erro lista só os nomes das variáveis e as regras violadas,
 * nunca os valores (para não vazar segredos em logs).
 */
export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });

  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map(
        (error) =>
          `  - ${error.property}: ${Object.keys(error.constraints ?? {}).join(', ')}`,
      )
      .join('\n');
    throw new Error(`Variáveis de ambiente inválidas:\n${details}`);
  }

  return env;
}

/**
 * Opções do `ConfigModule.forRoot` da aplicação. Em `test`, o `.env` local é
 * ignorado: os testes usam só as variáveis definidas em `test/setup/env.ts`,
 * para nunca apontarem para o banco de desenvolvimento ou de produção.
 */
export function buildConfigModuleOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): ConfigModuleOptions {
  return {
    isGlobal: true,
    cache: true,
    ignoreEnvFile: nodeEnv === 'test',
    validate: validateEnv,
  };
}

export const configModuleOptions = buildConfigModuleOptions();
