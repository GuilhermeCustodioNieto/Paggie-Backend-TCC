import { NotFoundException } from '@nestjs/common';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  function make(businessExists = true) {
    const qb = {
      insert: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orIgnore: jest.fn().mockReturnThis(),
      execute: jest.fn(),
    };
    const favorites = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      delete: jest.fn(),
      find: jest
        .fn()
        .mockResolvedValue([{ businessId: 'b2' }, { businessId: 'b1' }]),
      findAndCount: jest.fn().mockResolvedValue([[{ businessId: 'b1' }], 3]),
    };
    const businesses = {
      existsBy: jest.fn().mockResolvedValue(businessExists),
    };
    const businessService = {
      publicByIds: jest.fn().mockResolvedValue([{ id: 'b1' }]),
    };
    const service = new FavoritesService(
      favorites as never,
      businesses as never,
      businessService as never,
    );
    return { service, qb, favorites, businessService };
  }

  it('favoritar é idempotente (INSERT ... ON CONFLICT DO NOTHING)', async () => {
    const { service, qb } = make();
    await service.add('u1', 'b1');
    expect(qb.values).toHaveBeenCalledWith({ userId: 'u1', businessId: 'b1' });
    expect(qb.orIgnore).toHaveBeenCalled();
  });

  it('negócio inexistente é 404', async () => {
    await expect(make(false).service.add('u1', 'x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('remove só o favorito do próprio usuário', async () => {
    const { service, favorites } = make();
    await service.remove('u1', 'b1');
    expect(favorites.delete).toHaveBeenCalledWith({
      userId: 'u1',
      businessId: 'b1',
    });
  });

  it('ids e lista paginada usam o formato público do negócio', async () => {
    const { service, businessService } = make();
    expect(await service.ids('u1')).toEqual(['b2', 'b1']);
    const page = await service.list('u1', { page: 1, limit: 1 });
    expect(businessService.publicByIds).toHaveBeenCalledWith(['b1']);
    expect(page).toMatchObject({
      items: [{ id: 'b1' }],
      total: 3,
      totalPages: 3,
    });
  });
});
