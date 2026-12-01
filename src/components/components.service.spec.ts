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

function setup() {
  const txRepo = {
    delete: jest.fn().mockResolvedValue({}),
    upsert: jest.fn().mockResolvedValue({}),
  };
  const manager = {
    transaction: jest.fn((work: (m: unknown) => Promise<unknown>) =>
      work({ getRepository: () => txRepo }),
    ),
    getRepository: jest.fn(),
  };
  const componentRepository = {
    manager,
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
  };
  const componentDataRepository = { create: jest.fn(), save: jest.fn() };
  const service = new ComponentsService(
    componentRepository as never,
    componentDataRepository as never,
  );
  return { service, txRepo, manager, componentRepository };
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
