import { NotFoundException } from '@nestjs/common';
import { FindOperator } from 'typeorm';
import { CacheGroups } from '../cache/cache-keys';
import { ProductsService, toProductView } from './products.service';

describe('toProductView', () => {
  it('imagens como URLs na ordem de posição, negócio como id', () => {
    const view = toProductView({
      id: 'p1',
      business: 'b1',
      images: [
        { id: 'i2', url: 'b.png', position: 1 },
        { id: 'i1', url: 'a.png', position: 0 },
        { id: 'i3', url: null, position: 2 },
      ],
    } as never);
    expect(view.business).toBe('b1');
    expect(view.images).toEqual(['a.png', 'b.png']);
    expect(view.imageList.map((i) => i.id)).toEqual(['i1', 'i2', 'i3']);
  });
});

describe('ProductsService', () => {
  function make(product: object | null = null) {
    const productRepository = {
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
      findOne: jest.fn().mockResolvedValue(product),
      save: jest.fn((x: object) => Promise.resolve({ id: 'p1', ...x })),
      create: jest.fn((x: object) => x),
      remove: jest.fn(),
    };
    const businessRepository = { findOne: jest.fn() };
    const imageRepository = {
      findOne: jest.fn(),
      delete: jest.fn(),
      save: jest.fn(),
      create: jest.fn((x: object) => x),
    };
    const images = {
      upload: jest.fn().mockResolvedValue('key'),
      remove: jest.fn(),
    };
    const cache = {
      getOrSet: jest.fn(
        (_g: string, _k: unknown[], _ttl: number, load: () => unknown) =>
          load(),
      ),
      invalidate: jest.fn(),
    };
    const invalidator = { products: jest.fn(), productsById: jest.fn() };
    const service = new ProductsService(
      productRepository as never,
      businessRepository as never,
      imageRepository as never,
      images as never,
      cache as never,
      invalidator as never,
    );
    return {
      service,
      productRepository,
      businessRepository,
      images,
      cache,
      invalidator,
    };
  }

  it('busca trata % e _ como texto, não como curinga', async () => {
    const { service, productRepository } = make();
    await service.findAll({ search: '50%_off', page: 1, limit: 20 } as never);
    const where = (
      productRepository.findAndCount.mock.calls[0] as [
        { where: { name: FindOperator<string> } },
      ]
    )[0].where;
    expect(where.name.value).toBe('%50\\%\\_off%');
  });

  it('listagem de um negócio usa o cache do negócio; busca global não', async () => {
    const { service, cache } = make();
    await service.findAll({ page: 1, limit: 20 } as never);
    expect(cache.getOrSet).not.toHaveBeenCalled();
    await service.findAll({ businessId: 'b1', page: 1, limit: 20 } as never);
    expect(cache.getOrSet).toHaveBeenCalledWith(
      CacheGroups.businessProducts('b1'),
      expect.any(Array),
      120,
      expect.any(Function),
    );
  });

  it('criar em negócio inexistente é 404', async () => {
    const { service, businessRepository } = make();
    businessRepository.findOne.mockResolvedValue(null);
    await expect(
      service.create({ businessId: 'x', name: 'Bolo' } as never),
    ).rejects.toThrow(NotFoundException);
  });

  it('remover apaga as imagens do storage e invalida o negócio', async () => {
    const { service, images, invalidator } = make({
      id: 'p1',
      business: 'b1',
      images: [{ imageKey: 'k1' }, { imageKey: 'k2' }],
    });
    await service.remove('p1');
    expect(images.remove.mock.calls).toEqual([['k1'], ['k2']]);
    expect(invalidator.products).toHaveBeenCalledWith(['b1']);
  });

  it('remover imagem de outro produto é 404', async () => {
    const { service } = make();
    await expect(service.removeImage('p1', 'i9')).rejects.toThrow(
      'Imagem não encontrada',
    );
  });
});
