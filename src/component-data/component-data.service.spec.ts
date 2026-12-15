import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ComponentDataService } from './component-data.service';

describe('ComponentDataService', () => {
  function make(
    opts: {
      component?: object | null;
      data?: object | null;
      products?: object[];
    } = {},
  ) {
    const dataRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          opts.data === undefined
            ? { id: 'd1', imageKey: 'old.png', products: [] }
            : opts.data,
        ),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'd1', ...x })),
      merge: jest.fn((a: object, b: object) => Object.assign(a, b)),
      delete: jest.fn(),
    };
    const componentRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          opts.component === undefined
            ? { id: 'c1', pageId: 'pg1' }
            : opts.component,
        ),
    };
    const productRepo = {
      find: jest.fn().mockResolvedValue(opts.products ?? [{ id: 'p1' }]),
    };
    const images = {
      upload: jest.fn().mockResolvedValue('new.png'),
      remove: jest.fn(),
      replace: jest.fn().mockResolvedValue('replaced.png'),
    };
    const invalidator = {
      siteOfPage: jest.fn(),
      siteOfComponentData: jest.fn(),
    };
    const service = new ComponentDataService(
      dataRepo as never,
      componentRepo as never,
      productRepo as never,
      images as never,
      invalidator as never,
    );
    return { service, dataRepo, images, invalidator };
  }

  const file = { buffer: Buffer.from('img') } as Express.Multer.File;

  it('cria com imagem no storage e invalida o site da página', async () => {
    const { service, dataRepo, invalidator } = make();
    await service.create(
      { componentId: 'c1', productIds: ['p1'] } as never,
      file,
    );
    expect(dataRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        imageKey: 'new.png',
        products: [{ id: 'p1' }],
      }),
    );
    expect(invalidator.siteOfPage).toHaveBeenCalledWith('pg1');
  });

  it('produto inexistente ou componente inexistente é 404', async () => {
    await expect(
      make({ products: [] }).service.create({
        componentId: 'c1',
        productIds: ['p1'],
      } as never),
    ).rejects.toThrow('Um ou mais produtos');
    await expect(
      make({ component: null }).service.create({ componentId: 'x' } as never),
    ).rejects.toThrow(NotFoundException);
  });

  it('nova imagem no update apaga a antiga só depois de salvar', async () => {
    const { service, dataRepo, images } = make();
    await service.update('d1', {} as never, file);
    expect(dataRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ imageKey: 'new.png' }),
    );
    expect(images.remove).toHaveBeenCalledWith('old.png');
    expect(dataRepo.save.mock.invocationCallOrder[0]).toBeLessThan(
      images.remove.mock.invocationCallOrder[0],
    );
  });

  it('remover apaga a imagem; updateImage sem arquivo é 400', async () => {
    const { service, images } = make();
    await service.remove('d1');
    expect(images.remove).toHaveBeenCalledWith('old.png');
    await expect(service.updateImage('d1', undefined as never)).rejects.toThrow(
      BadRequestException,
    );
  });
});
