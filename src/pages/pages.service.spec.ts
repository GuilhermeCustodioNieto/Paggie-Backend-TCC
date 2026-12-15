import { NotFoundException } from '@nestjs/common';
import { PagesService } from './pages.service';
import { TypePage } from './entities/TypePage';

describe('PagesService', () => {
  function make(existing: Record<string, unknown> | null = null) {
    const taken = new Set<string>(['contato']);
    const repo = {
      existsBy: jest.fn(({ slug }: { slug: string }) =>
        Promise.resolve(taken.has(slug)),
      ),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'pg1', ...x })),
      findOne: jest.fn().mockResolvedValue(existing ?? { id: 'pg1' }),
      remove: jest.fn((x: object) => Promise.resolve(x)),
    };
    const invalidator = { sites: jest.fn() };
    const limits = { assertCanAddPage: jest.fn() };
    const service = new PagesService(
      repo as never,
      invalidator as never,
      limits as never,
    );
    return { service, repo, invalidator, limits };
  }

  it('cria página no site certo, com slug único e checando o limite do plano', async () => {
    const { service, repo, invalidator, limits } = make();
    await service.create({ siteId: 's1', title: 'Contato' } as never);

    expect(limits.assertCanAddPage).toHaveBeenCalledWith('s1');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ site: { id: 's1' }, slug: 'contato-2' }),
    );
    expect(invalidator.sites).toHaveBeenCalledWith(['s1']);
  });

  it('páginas internas (não visíveis ao cliente) não contam no limite', async () => {
    const { service, limits } = make();
    const internal = Object.values(TypePage).find(
      (t) => t !== TypePage.CUSTOMER_VIEW,
    );
    await service.create({
      siteId: 's1',
      title: 'Interna',
      type: internal,
    } as never);
    expect(limits.assertCanAddPage).not.toHaveBeenCalled();
  });

  it('renomear muda o slug, mas a home continua "home" e o site não muda', async () => {
    const page = { id: 'pg1', slug: 'sobre', site: { id: 's1' } };
    const { service, repo } = make(page);
    await service.update('pg1', { title: 'Quem somos', siteId: 'outro' });
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'quem-somos', site: { id: 's1' } }),
    );

    const home = { id: 'pg2', slug: 'home', site: { id: 's1' } };
    const second = make(home);
    await second.service.update('pg2', { title: 'Início' });
    expect(second.repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'home' }),
    );
  });

  it('remover invalida o cache do site; inexistente é 404', async () => {
    const { service, invalidator } = make({ id: 'pg1', site: { id: 's1' } });
    await service.remove('pg1');
    expect(invalidator.sites).toHaveBeenCalledWith(['s1']);

    const missing = make();
    missing.repo.findOne.mockResolvedValue(null);
    await expect(missing.service.remove('x')).rejects.toThrow(
      NotFoundException,
    );
    await expect(missing.service.update('x', {})).rejects.toThrow(
      NotFoundException,
    );
  });
});
