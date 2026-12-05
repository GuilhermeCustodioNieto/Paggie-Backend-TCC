import { Throttle } from '@nestjs/throttler';

/** Limite padrão por IP para toda a API. */
export const DEFAULT_RATE_LIMIT = { ttl: 60_000, limit: 300 };

/**
 * Rotas sensíveis (login, cadastro, e-mails, reset): poucas tentativas por
 * minuto por IP, contra força bruta e spam de e-mail [S19].
 */
export const SensitiveRateLimit = () =>
  Throttle({ default: { ttl: 60_000, limit: 5 } });

/**
 * `THROTTLE_ENABLED=false` desliga o rate limit (testes de integração).
 * Lido a cada request para os testes poderem ligá-lo numa suíte específica.
 * O contador fica no Redis (RedisThrottlerStorage), valendo entre instâncias.
 */
export const isRateLimitDisabled = () =>
  process.env.THROTTLE_ENABLED === 'false';
