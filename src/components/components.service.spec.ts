import { In, Not } from 'typeorm';
import { ComponentsService } from './components.service';
import { Component } from './entities/component.entity';
import { CreateComponentDto } from './dto/create-component.dto';

const pageId = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0001';

const dto = (id: string, extra: Partial<CreateComponentDto> = {}) =>
  ({
    id,
    parentId: null,
    componentName: 'Text',
    x: 1,
    y: 2,
    width: '100',
    height: '50',
    pageId,
    props: { text: 'oi' },
    ...extra,
  }) as CreateComponentDto;

function setup(
  page: { id: string; version: number } | null = { id: pageId, version: 3 },
) {
  const txRepo = {
    delete: jest.fn().mockResolvedValue({}),
    upsert: jest.fn().mockResolvedValue({}),
  };
  const tx = {
    getRepository: () => txRepo,
    findOne: jest.fn().mockResolvedValue(page),
    find: jest
      .fn()
      .mockResolvedValue([{ data: { imageKey: 'images/component/old.webp' } }]),
    update: jest.fn().mockResolvedValue({}),
    save: jest.fn(),
    create: jest.fn((_e: unknown, v: object) => v),
    findBy: jest.fn().mockResolvedValue([]),
  };
  const manager = {
    transaction: jest.fn((work: (m: unknown) => Promise<unknown>) => work(tx)),
    getRepository: jest.fn(),
  };
  const componentRepository = {
    manager,
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
  };
  const componentDataRepository = { create: jest.fn(), save: jest.fn() };
  const images = {
    upload: jest.fn().mockResolvedValue('images/component/new.webp'),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ComponentsService(
    componentRepository as never,
    componentDataRepository as never,
    images as never,
    { siteOfPage: jest.fn() } as never,
    { assertComponents: jest.fn() } as never,
  );
  return { service, txRepo, manager, componentRepository, tx, images };
}

describe('ComponentsService.bulkCreateOrUpdate', () => {
  it('em uma transação, apaga da página os ausentes e faz upsert por id', async () => {
    const { service, txRepo, manager } = setup();

    await service.bulkCreateOrUpdate([dto('a'), dto('b')], pageId);

    expect(manager.transaction).toHaveBeenCalledTimes(1);
    expect(txRepo.delete).toHaveBeenCalledWith({
      pageId,
      id: Not(In(['a', 'b'])),
    });
    expect(txRepo.upsert).toHaveBeenCalledWith(
      [
        expect.objectContaining({ id: 'a', pageId, componentName: 'Text' }),
        expect.objectContaining({ id: 'b', pageId }),
      ],
      ['id'],
    );
  });

  it('usa o pageId da rota, não o do body', async () => {
    const { service, txRepo } = setup();

    await service.bulkCreateOrUpdate(
      [dto('a', { pageId: 'outra-pagina' })],
      pageId,
    );

    const [rows] = txRepo.upsert.mock.calls[0] as [Partial<Component>[]];
    expect(rows[0].pageId).toBe(pageId);
  });

  it('lista vazia apaga todos os componentes da página e não faz upsert', async () => {
    const { service, txRepo } = setup();

    await service.bulkCreateOrUpdate([], pageId);

    expect(txRepo.delete).toHaveBeenCalledWith({ pageId });
    expect(txRepo.upsert).not.toHaveBeenCalled();
  });

  it('nunca monta SQL com os valores recebidos', async () => {
    const { service, txRepo, componentRepository } = setup();
    const payload = `x'); DROP TABLE component; --`;

    await service.bulkCreateOrUpdate(
      [dto('a', { componentName: payload })],
      pageId,
    );

    expect(componentRepository).not.toHaveProperty('query');
    const [rows] = txRepo.upsert.mock.calls[0] as [Partial<Component>[]];
    expect(rows[0].componentName).toBe(payload);
  });
});

describe('ComponentsService.bulkCreateOrUpdate — concorrência e imagens [B13]', () => {
  it('incrementa e devolve a versão da página', async () => {
    const { service, tx } = setup();

    const result = await service.bulkCreateOrUpdate([dto('a')], pageId, [], 3);

    expect(result.version).toBe(4);
    expect(tx.update).toHaveBeenCalledWith(expect.anything(), pageId, {
      version: 4,
    });
  });

  it('versão desatualizada → 409 sem gravar nada', async () => {
    const { service, txRepo } = setup();

    await expect(
      service.bulkCreateOrUpdate([dto('a')], pageId, [], 2),
    ).rejects.toMatchObject({ status: 409 });
    expect(txRepo.delete).not.toHaveBeenCalled();
    expect(txRepo.upsert).not.toHaveBeenCalled();
  });

  it('sem versão no payload não checa (compatibilidade)', async () => {
    const { service } = setup();
    await expect(
      service.bulkCreateOrUpdate([dto('a')], pageId),
    ).resolves.toMatchObject({ version: 4 });
  });

  it('página inexistente → 404', async () => {
    const { service } = setup(null);
    await expect(service.bulkCreateOrUpdate([], pageId)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('sobe a imagem do campo file_<i>, grava a chave e apaga a dos removidos', async () => {
    const { service, images, tx } = setup();
    const file = {
      fieldname: 'file_0',
      buffer: Buffer.from('img'),
    } as Express.Multer.File;

    await service.bulkCreateOrUpdate(
      [dto('a', { data: { type: 'image' } })],
      pageId,
      [file],
    );

    expect(images.upload).toHaveBeenCalledWith('component', file.buffer);
    expect(tx.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ imageKey: 'images/component/new.webp' }),
    );
    expect(images.remove).toHaveBeenCalledWith('images/component/old.webp');
  });

  it('se a transação falha, apaga a imagem recém-enviada', async () => {
    const { service, images } = setup();
    const file = {
      fieldname: 'file_0',
      buffer: Buffer.from('img'),
    } as Express.Multer.File;

    await expect(
      service.bulkCreateOrUpdate(
        [dto('a', { data: { type: 'image' } })],
        pageId,
        [file],
        1,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(images.remove).toHaveBeenCalledWith('images/component/new.webp');
  });
});

describe('ComponentsService.assertIdsAvailableFor', () => {
  it('recusa id que já pertence a outra página', async () => {
    const { service, componentRepository } = setup();
    const count = jest.fn().mockResolvedValue(1);
    Object.assign(componentRepository, { count });

    await expect(service.assertIdsAvailableFor(['a'], pageId)).rejects.toThrow(
      'Componente pertence a outra página',
    );
    expect(count).toHaveBeenCalledWith({
      where: { id: In(['a']), pageId: Not(pageId) },
    });
  });

  it('aceita ids novos ou da própria página e não consulta lista vazia', async () => {
    const { service, componentRepository } = setup();
    const count = jest.fn().mockResolvedValue(0);
    Object.assign(componentRepository, { count });

    await expect(
      service.assertIdsAvailableFor(['a'], pageId),
    ).resolves.toBeUndefined();
    await service.assertIdsAvailableFor([], pageId);
    expect(count).toHaveBeenCalledTimes(1);
  });
});
