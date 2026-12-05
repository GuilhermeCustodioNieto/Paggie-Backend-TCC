import {
  Global,
  Inject,
  Logger,
  Module,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthIndicators } from '../health/health-indicators';
import { createRedisClient, REDIS_CLIENT, type RedisClient } from './redis';

/** Uma conexão Redis para o processo todo (cache + rate limit). */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createRedisClient(config.get<string>('REDIS_URL')),
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnModuleInit, OnModuleDestroy {
  constructor(
    @Inject(REDIS_CLIENT) private readonly client: RedisClient | null,
    private readonly health: HealthIndicators,
  ) {}

  onModuleInit(): void {
    const client = this.client;
    this.health.register('redis', () =>
      Promise.resolve(!client ? 'disabled' : client.isReady ? 'up' : 'down'),
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.client?.isOpen) return;
    try {
      await this.client.quit();
    } catch (error) {
      new Logger('Redis').warn(`Erro ao fechar: ${(error as Error).message}`);
    }
  }
}
