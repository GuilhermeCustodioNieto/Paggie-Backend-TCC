import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import { CACHE_PREFIX } from './cache-keys';
import { REDIS_CLIENT, type RedisClient } from './redis';

/**
 * Contagem atômica em uma janela fixa + bloqueio. KEYS[1] = contador,
 * KEYS[2] = bloqueio; ARGV = ttl ms, limite, duração do bloqueio ms.
 * Devolve [hits, ms até expirar, bloqueado (0/1), ms até desbloquear].
 */
const INCREMENT = `
local blockTtl = redis.call('PTTL', KEYS[2])
if blockTtl > 0 then
  return {tonumber(redis.call('GET', KEYS[1]) or ARGV[2]) + 1, redis.call('PTTL', KEYS[1]), 1, blockTtl}
end
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); ttl = tonumber(ARGV[1]) end
if hits > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3])
  return {hits, ttl, 1, tonumber(ARGV[3])}
end
return {hits, ttl, 0, 0}
`;

/**
 * Store do @nestjs/throttler no Redis: o limite vale entre instâncias da
 * API [E0.4/E1.6]. Com o Redis fora do ar (ou sem REDIS_URL), conta na
 * memória do processo — o rate limit continua existindo, só por instância.
 */
@Injectable()
export class RedisThrottlerStorage
  implements ThrottlerStorage, OnModuleDestroy
{
  private readonly memory = new ThrottlerStorageService();

  constructor(
    @Inject(REDIS_CLIENT) private readonly client: RedisClient | null,
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    if (this.client?.isReady) {
      try {
        const base = `${CACHE_PREFIX}:throttle:${throttlerName}:${key}`;
        const [totalHits, timeToExpire, blocked, timeToBlockExpire] =
          (await this.client.eval(INCREMENT, {
            keys: [`${base}:hits`, `${base}:block`],
            arguments: [
              String(ttl),
              String(limit),
              String(blockDuration || ttl),
            ],
          })) as number[];
        return {
          totalHits,
          timeToExpire: Math.ceil(timeToExpire / 1000),
          isBlocked: blocked === 1,
          timeToBlockExpire: Math.ceil(timeToBlockExpire / 1000),
        };
      } catch {
        // cai para a memória
      }
    }
    return this.memory.increment(key, ttl, limit, blockDuration, throttlerName);
  }

  onModuleDestroy(): void {
    this.memory.onApplicationShutdown();
  }
}
