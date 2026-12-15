import { NotFoundException } from '@nestjs/common';
import { CacheGroups } from '../cache/cache-keys';
import { PlansService } from './plans.service';

describe('PlansService', () => {
  function make(plan: object | null = { id: 'p1', name: 'Plus', price: 10 }) {
    const repo = {
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve(x)),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(plan),
      merge: jest.fn((a: object, b: object) => ({ ...a, ...b })),
      delete: jest.fn(),
    };
    const cache = {
      getOrSet: jest.fn(
        (_g: string, _k: unknown[], _ttl: number, load: () => unknown) =>
          load(),
      ),
      invalidate: jest.fn(),
    };
    return {
      service: new PlansService(repo as never, cache as never),
      repo,
      cache,
    };
  }

  it('lista pública não carrega os vendedores do plano', async () => {
    const { service, repo } = make();
    await service.findAll();
    expect(repo.find).toHaveBeenCalledWith({ order: { price: 'ASC' } });
  });

  it('toda escrita invalida o cache de planos', async () => {
    const { service, cache } = make();
    await service.create({ name: 'Novo' } as never);
    await service.update('p1', { price: 20 } as never);
    await service.remove('p1');
    expect(cache.invalidate).toHaveBeenCalledTimes(3);
    expect(cache.invalidate).toHaveBeenCalledWith(CacheGroups.plans());
  });

  it('plano inexistente é 404 (antes era 500)', async () => {
    const { service, repo, cache } = make(null);
    await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
    await expect(service.update('x', {} as never)).rejects.toThrow(
      NotFoundException,
    );
    expect(repo.save).not.toHaveBeenCalled();
    expect(cache.invalidate).not.toHaveBeenCalled();
  });
});
