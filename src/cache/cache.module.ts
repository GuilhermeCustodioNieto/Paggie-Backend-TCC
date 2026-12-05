import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import KeyvRedis from '@keyv/redis';
import { Keyv } from 'keyv';
import { CacheService } from './cache.service';
import { ContentInvalidator } from './content-invalidator';
import { REDIS_CLIENT, type RedisClient } from './redis';
import { RedisModule } from './redis.module';
import { RedisThrottlerStorage } from './redis-throttler.storage';

/**
 * Redis como cache (cache-aside) e store do rate limit [E1.6]. Sem REDIS_URL,
 * cache e rate limit ficam na memória do processo (dev).
 */
@Global()
@Module({
  imports: [
    RedisModule,
    NestCacheModule.registerAsync({
      imports: [RedisModule],
      inject: [ConfigService, REDIS_CLIENT],
      useFactory: (config: ConfigService, client: RedisClient | null) => ({
        ttl: (config.get<number>('CACHE_TTL_SECONDS') ?? 60) * 1000,
        stores: client
          ? [
              new Keyv({
                store: new KeyvRedis(client, { connectionTimeout: 300 }),
                namespace: '',
              }).on('error', () => undefined),
            ]
          : undefined,
      }),
    }),
  ],
  providers: [CacheService, ContentInvalidator, RedisThrottlerStorage],
  exports: [CacheService, ContentInvalidator, RedisThrottlerStorage],
})
export class CacheModule {}
