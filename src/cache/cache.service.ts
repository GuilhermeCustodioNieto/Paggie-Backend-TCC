import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REDIS_CLIENT, type RedisClient } from './redis';
import type { Cache } from 'cache-manager';
import { randomBytes } from 'node:crypto';
import { generationKey, valueKey } from './cache-keys';

/** Tempo máximo de uma operação no cache antes de desistir e ir ao banco. */
const CACHE_TIMEOUT_MS = 300;
/** Geração sem TTL curto: se expirar, só causa uma invalidação a mais. */
const GENERATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface CacheStats {
  hits: number;
  misses: number;
  errors: number;
  hitRate: number;
}

/**
 * Cache-aside sobre o @nestjs/cache-manager (Redis via Keyv). Regras [E1.6]:
 * - nunca lança: cache fora do ar = consulta direta ao banco;
 * - só para dados públicos ou com o id do usuário na chave; nunca senha/token;
 * - toda escrita que muda dado cacheado chama `invalidate(grupo)`.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly counters = { hits: 0, misses: 0, errors: 0 };

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    @Optional()
    @Inject(REDIS_CLIENT)
    private readonly redis: RedisClient | null = null,
    @Optional() config?: ConfigService,
  ) {
    this.enabled = config?.get<string>('CACHE_ENABLED') !== 'false';
  }

  private readonly enabled: boolean;

  /**
   * Redis configurado mas desconectado: nem tenta (cada tentativa custaria o
   * timeout). Sem Redis, o store é a memória do processo e está sempre pronto.
   */
  private get available(): boolean {
    return this.enabled && (!this.redis || this.redis.isReady);
  }

  /**
   * Lê do cache ou executa `load` e guarda o resultado. `undefined` não é
   * guardado (use null para "não existe"). Exceções de `load` propagam.
   */
  async getOrSet<T>(
    group: string,
    parts: unknown[],
    ttlSeconds: number,
    load: () => Promise<T>,
  ): Promise<T> {
    if (!this.available) {
      this.counters.misses++;
      return load();
    }
    const generation = await this.generation(group);
    const key = generation ? valueKey(group, generation, parts) : null;

    if (key) {
      const cached = await this.safe(() => this.cache.get<T>(key));
      if (cached !== undefined && cached !== null) {
        this.counters.hits++;
        return cached;
      }
    }
    this.counters.misses++;
    const value = await load();
    if (key && value !== undefined) {
      void this.safe(() => this.cache.set(key, value, ttlSeconds * 1000));
    }
    return value;
  }

  /** Invalida tudo do grupo (troca a geração). Nunca lança. */
  async invalidate(...groups: string[]): Promise<void> {
    if (!this.available) {
      if (this.enabled && groups.length > 0) {
        // Com o Redis fora, a escrita não alcança o cache; o TTL limita o
        // tempo de dado velho quando ele voltar.
        this.counters.errors++;
        this.logger.warn(
          `Invalidação perdida (Redis fora): ${groups.join(', ')}`,
        );
      }
      return;
    }
    await Promise.all(
      groups.map((group) =>
        this.safe(() =>
          this.cache.set(
            generationKey(group),
            newGeneration(),
            GENERATION_TTL_MS,
          ),
        ),
      ),
    );
  }

  stats(): CacheStats {
    const { hits, misses, errors } = this.counters;
    const total = hits + misses;
    return { hits, misses, errors, hitRate: total ? hits / total : 0 };
  }

  resetStats(): void {
    Object.assign(this.counters, { hits: 0, misses: 0, errors: 0 });
  }

  /** Geração atual do grupo (cria se não existir); null se o cache caiu. */
  private async generation(group: string): Promise<string | null> {
    const key = generationKey(group);
    const current = await this.safe(() => this.cache.get<string>(key), null);
    if (current === null) return null;
    if (current) return current;
    const created = newGeneration();
    const ok = await this.safe(
      () => this.cache.set(key, created, GENERATION_TTL_MS).then(() => true),
      false,
    );
    return ok ? created : null;
  }

  private async safe<T>(op: () => Promise<T>): Promise<T | undefined>;
  private async safe<T, F>(op: () => Promise<T>, fallback: F): Promise<T | F>;
  private async safe<T, F>(
    op: () => Promise<T>,
    fallback?: F,
  ): Promise<T | F | undefined> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        op(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('timeout')),
            CACHE_TIMEOUT_MS,
          );
        }),
      ]);
    } catch (error) {
      this.counters.errors++;
      this.logger.debug(`cache indisponível: ${(error as Error).message}`);
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }
}

const newGeneration = () => randomBytes(4).toString('hex');
