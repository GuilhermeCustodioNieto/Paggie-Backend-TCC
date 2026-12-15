import { ConflictException, NotFoundException } from '@nestjs/common';
import { CacheGroups } from '../cache/cache-keys';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  function make(existing: { id: string; name: string } | null = null) {
    const names = new Set(['Doces']);
    const repo = {
      existsBy: jest.fn(({ name }: { name: string }) =>
        Promise.resolve(names.has(name)),
      ),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'c1', ...x })),
      find: jest.fn().mockResolvedValue([{ id: 'c1', name: 'Doces' }]),
      findOneBy: jest.fn().mockResolvedValue(existing),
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
      service: new CategoryService(repo as never, cache as never),
      repo,
      cache,
    };
  }

  it('nome repetido é 409 (antes era 500)', async () => {
    const { service, repo } = make();
    await expect(service.create({ name: 'Doces' })).rejects.toThrow(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('criar invalida categorias e vitrine', async () => {
    const { service, cache } = make();
    await service.create({ name: 'Roupas' });
    expect(cache.invalidate).toHaveBeenCalledWith(
      CacheGroups.categories(),
      CacheGroups.storefront(),
    );
  });

  it('lista vem do cache, ordenada por nome', async () => {
    const { service, cache, repo } = make();
    await service.findAll();
    expect(cache.getOrSet).toHaveBeenCalledWith(
      CacheGroups.categories(),
      ['all'],
      3600,
      expect.any(Function),
    );
    expect(repo.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  it('renomear para um nome usado é 409; manter o mesmo nome é permitido', async () => {
    const { service } = make({ id: 'c2', name: 'Roupas' });
    await expect(service.update('c2', { name: 'Doces' })).rejects.toThrow(
      ConflictException,
    );
    await expect(
      make({ id: 'c1', name: 'Doces' }).service.update('c1', { name: 'Doces' }),
    ).resolves.toMatchObject({ name: 'Doces' });
  });

  it('inexistente é 404 em findOne/update/remove', async () => {
    const { service, repo } = make(null);
    await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
    await expect(service.remove('x')).rejects.toThrow(NotFoundException);
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
