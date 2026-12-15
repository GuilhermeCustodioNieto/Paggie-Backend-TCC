import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Component } from '../components/entities/component.entity';
import { TypePage } from '../pages/entities/TypePage';
import { TemplatesService } from './templates.service';

type Limits = {
  plan: string;
  templatesLimit: number | null;
  pagesLimit: number | null;
  componentsLimit: number | null;
};

describe('TemplatesService', () => {
  const catalog = [
    { id: 't1', name: 'A', pages: [{ id: 'x', type: TypePage.CUSTOMER_VIEW }] },
    { id: 't2', name: 'B', pages: [] },
  ];
  const templatePages = [
    {
      id: 'tp1',
      title: 'Home',
      slug: 'home',
      status: 'VISIBLE',
      type: TypePage.CUSTOMER_VIEW,
      components: [
        { id: 'c1', parentId: null, componentName: 'Box', data: null },
        {
          id: 'c2',
          parentId: 'c1',
          componentName: 'Image',
          data: { id: 'd1', type: 'image', imageKey: 'tpl/img.png' },
        },
      ],
    },
  ];

  function make(limits: Partial<Limits> = {}, transactionFails = false) {
    const full: Limits = {
      plan: 'Plano Gratuito',
      templatesLimit: 1,
      pagesLimit: 5,
      componentsLimit: 50,
      ...limits,
    };
    const manager = {
      find: jest
        .fn()
        .mockResolvedValue([
          { id: 'old', components: [{ data: { imageKey: 'old.png' } }] },
        ]),
      update: jest.fn(),
      delete: jest.fn(),
      create: jest.fn((_e: unknown, x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'np1', ...x })),
      insert: jest.fn<
        void,
        [unknown, { id: string; parentId: string | null }]
      >(),
    };
    const repos: Record<string, Record<string, jest.Mock>> = {
      Site: {
        find: jest.fn().mockResolvedValue(catalog),
        existsBy: jest.fn(),
        findOneOrFail: jest.fn().mockResolvedValue({ index: { id: 'tp1' } }),
      },
      Page: { find: jest.fn().mockResolvedValue(templatePages) },
    };
    const dataSource = {
      getRepository: (e: { name: string }) => repos[e.name],
      transaction: jest.fn((fn: (m: typeof manager) => unknown) =>
        transactionFails ? Promise.reject(new Error('boom')) : fn(manager),
      ),
    };
    const images = {
      duplicate: jest.fn().mockResolvedValue('copy.png'),
      remove: jest.fn(),
    };
    const planLimits = {
      forUser: jest.fn().mockResolvedValue(full),
      forSite: jest.fn().mockResolvedValue(full),
    };
    const invalidator = { sites: jest.fn() };
    const service = new TemplatesService(
      dataSource as never,
      images as never,
      planLimits as never,
      invalidator as never,
    );
    return { service, manager, images, invalidator };
  }

  it('lista marca como disponíveis só os templates do plano (admin vê todos)', async () => {
    const { service } = make({ templatesLimit: 1 });
    expect(
      (await service.list('u1', false)).map((t) => [
        t.id,
        t.available,
        t.pages,
      ]),
    ).toEqual([
      ['t1', true, 1],
      ['t2', false, 0],
    ]);
    expect(
      (await make({ templatesLimit: 0 }).service.list('a', true)).every(
        (t) => t.available,
      ),
    ).toBe(true);
    expect(
      (await make({ templatesLimit: null }).service.list('u', false)).every(
        (t) => t.available,
      ),
    ).toBe(true);
  });

  it('template fora do plano é 403 PLAN_LIMIT; inexistente é 404', async () => {
    const { service } = make();
    await expect(service.apply('s1', 't2', 'u1', false)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.apply('s1', 'nada', 'u1', false)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('template maior que o limite de páginas ou de tipos de componente é recusado', async () => {
    await expect(
      make({ pagesLimit: 0 }).service.apply('s1', 't1', 'u1', false),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      make({ componentsLimit: 1 }).service.apply('s1', 't1', 'u1', false),
    ).rejects.toThrow(/2 tipos de componente/);
  });

  it('cópia profunda: novos IDs, hierarquia preservada, imagens duplicadas e antigas apagadas', async () => {
    const { service, manager, images, invalidator } = make();
    await service.apply('s1', 't1', 'u1', false);

    const inserted = manager.insert.mock.calls.map((c) => c[1]);
    expect(manager.insert.mock.calls.every((c) => c[0] === Component)).toBe(
      true,
    );
    expect(inserted[0].id).not.toBe('c1');
    expect(inserted[1].parentId).toBe(inserted[0].id);
    expect(images.duplicate).toHaveBeenCalledWith('tpl/img.png');
    expect(images.remove).toHaveBeenCalledWith('old.png');
    expect(images.remove).not.toHaveBeenCalledWith('copy.png');
    expect(invalidator.sites).toHaveBeenCalledWith(['s1']);
  });

  it('falha na transação apaga as cópias das imagens', async () => {
    const { service, images } = make({}, true);
    await expect(service.apply('s1', 't1', 'u1', false)).rejects.toThrow(
      'boom',
    );
    expect(images.remove).toHaveBeenCalledWith('copy.png');
    expect(images.remove).not.toHaveBeenCalledWith('old.png');
  });
});
