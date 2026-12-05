import { Logger } from '@nestjs/common';
import { createClient } from '@keyv/redis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');
/** Cliente sem módulos extras (o tipo genérico do createClient). */
function build(url: string) {
  return createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: (retries: number) =>
        Math.min(250 * 2 ** retries, 10_000),
    },
  });
}
export type RedisClient = ReturnType<typeof build>;

/**
 * Cliente Redis compartilhado (cache e rate limit). Sem fila offline: com o
 * Redis fora do ar os comandos falham na hora e quem chamou cai no banco /
 * na memória, em vez de ficar esperando [E1.6 — degradação]. Reconecta
 * sozinho com backoff. Null quando REDIS_URL não está definido.
 */
export function createRedisClient(url: string | undefined): RedisClient | null {
  if (!url) return null;
  const logger = new Logger('Redis');
  let lastError = 0;

  const client = build(url);
  client.on('error', (error: Error) => {
    // Um alerta a cada 30 s no máximo, para não inundar o log.
    if (Date.now() - lastError > 30_000) {
      lastError = Date.now();
      logger.warn(`Redis indisponível, servindo sem cache: ${error.message}`);
    }
  });
  client.on('ready', () => logger.log('Redis conectado'));
  client.connect().catch(() => undefined); // o erro já foi para o listener
  return client;
}
