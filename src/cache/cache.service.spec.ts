import { CacheService } from './cache.service';

function memoryCache() {
  const store = new Map<string, unknown>();
  return {
    store,
    get: jest.fn((key: string) => Promise.resolve(store.get(key))),
    set: jest.fn((key: string, value: unknown) => {
      store.set(key, value);
      return Promise.resolve(value);
    }),
  };
}

describe('CacheService', () => {
  it('cache-aside: primeira leitura carrega, segunda vem do cache', async () => {
    const cache = new CacheService(memoryCache() as never);
    const load = jest.fn().mockResolvedValue({ a: 1 });

    await expect(cache.getOrSet('g', ['x'], 60, load)).resolves.toEqual({
      a: 1,
    });
    await expect(cache.getOrSet('g', ['x'], 60, load)).resolves.toEqual({
      a: 1,
    });

    expect(load).toHaveBeenCalledTimes(1);
    expect(cache.stats()).toMatchObject({ hits: 1, misses: 1, hitRate: 0.5 });
  });

  it('chaves diferentes não se misturam (filtros fazem parte da chave)', async () => {
    const cache = new CacheService(memoryCache() as never);
    await cache.getOrSet('g', [{ page: 1 }], 60, () => Promise.resolve('p1'));
    await expect(
      cache.getOrSet('g', [{ page: 2 }], 60, () => Promise.resolve('p2')),
    ).resolves.toBe('p2');
  });

  it('invalidate troca a geração do grupo: a próxima leitura recarrega', async () => {
    const cache = new CacheService(memoryCache() as never);
    const load = jest
      .fn()
      .mockResolvedValueOnce('v1')
      .mockResolvedValueOnce('v2');

    await cache.getOrSet('site:1', ['r'], 60, load);
    await cache.invalidate('site:1');

    await expect(cache.getOrSet('site:1', ['r'], 60, load)).resolves.toBe('v2');
  });

  it('invalidar um grupo não afeta outro', async () => {
    const cache = new CacheService(memoryCache() as never);
    const load = jest.fn().mockResolvedValue('x');
    await cache.getOrSet('site:1', ['r'], 60, load);
    await cache.getOrSet('site:2', ['r'], 60, load);

    await cache.invalidate('site:1');
    await cache.getOrSet('site:2', ['r'], 60, load);

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('cache fora do ar: serve do banco sem lançar [E1.6 degradação]', async () => {
    const broken = {
      get: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      set: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    };
    const cache = new CacheService(broken as never);

    await expect(
      cache.getOrSet('g', ['k'], 60, () => Promise.resolve('db')),
    ).resolves.toBe('db');
    await expect(cache.invalidate('g')).resolves.toBeUndefined();
    expect(cache.stats().errors).toBeGreaterThan(0);
  });

  it('Redis configurado mas desconectado: nem consulta o cache', async () => {
    const memory = memoryCache();
    const cache = new CacheService(
      memory as never,
      { isReady: false } as never,
    );

    await expect(
      cache.getOrSet('g', ['k'], 60, () => Promise.resolve('db')),
    ).resolves.toBe('db');
    await cache.invalidate('g');

    expect(memory.get).not.toHaveBeenCalled();
    expect(memory.set).not.toHaveBeenCalled();
  });

  it('CACHE_ENABLED=false desliga o cache', async () => {
    const memory = memoryCache();
    const config = { get: () => 'false' };
    const cache = new CacheService(memory as never, null, config as never);
    await cache.getOrSet('g', ['k'], 60, () => Promise.resolve('db'));
    expect(memory.get).not.toHaveBeenCalled();
  });

  it('cache lento: desiste em 300 ms e vai ao banco', async () => {
    jest.useFakeTimers();
    const hanging = {
      get: jest.fn(() => new Promise(() => undefined)),
      set: jest.fn(() => new Promise(() => undefined)),
    };
    const cache = new CacheService(hanging as never);

    const result = cache.getOrSet('g', ['k'], 60, () => Promise.resolve('db'));
    await jest.advanceTimersByTimeAsync(400);

    await expect(result).resolves.toBe('db');
    jest.useRealTimers();
  });

  it('erro do carregamento propaga e nada é guardado', async () => {
    const memory = memoryCache();
    const cache = new CacheService(memory as never);
    await expect(
      cache.getOrSet('g', ['k'], 60, () => Promise.reject(new Error('404'))),
    ).rejects.toThrow('404');
    expect([...memory.store.keys()].some((k) => k.endsWith(':k'))).toBe(false);
  });

  it('null não é tratado como acerto (ex.: slug inexistente)', async () => {
    const cache = new CacheService(memoryCache() as never);
    const load = jest.fn().mockResolvedValue(null);
    await cache.getOrSet('g', ['k'], 60, load);
    await cache.getOrSet('g', ['k'], 60, load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
