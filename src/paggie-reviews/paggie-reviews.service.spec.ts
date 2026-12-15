import { NotFoundException } from '@nestjs/common';
import { CacheGroups } from '../cache/cache-keys';
import { PaggieReviewsService } from './paggie-reviews.service';

describe('PaggieReviewsService', () => {
  function make(existing: object | null = { id: 'r1' }) {
    const repo = {
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'r1', ...x })),
      find: jest.fn().mockResolvedValue([]),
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
      service: new PaggieReviewsService(repo as never, cache as never),
      repo,
      cache,
    };
  }

  it('criar grava de fato (antes não salvava) e invalida o cache', async () => {
    const { service, repo, cache } = make();
    await service.create({ name: 'Ana', review: 'Ótimo' } as never);
    expect(repo.save).toHaveBeenCalled();
    expect(cache.invalidate).toHaveBeenCalledWith(CacheGroups.paggieReviews());
  });

  it('inexistente é 404 e não invalida nada', async () => {
    const { service, cache } = make(null);
    await expect(service.update('x', {} as never)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove('x')).rejects.toThrow(NotFoundException);
    expect(cache.invalidate).not.toHaveBeenCalled();
  });
});
