import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { StatusPage } from '../pages/entities/StatusPage';
import { TypePage } from '../pages/entities/TypePage';
import { Status } from '../user/entities/status';
import { Site } from './entities/site.entity';
import { Page } from '../pages/entities/page.entity';
import { SiteService } from './site.service';
import { TypeSite } from './entities/TypeSite';

describe('SiteService', () => {
  function make() {
    const siteRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      findOneOrFail: jest.fn((x: unknown) => Promise.resolve(x)),
      existsBy: jest.fn().mockResolvedValue(false),
      update: jest.fn(),
      manager: {},
    };
    const businessRepository = { findOne: jest.fn() };
    const pageRepository = { find: jest.fn() };
    const componentRepository = { find: jest.fn().mockResolvedValue([]) };
    const config = { get: () => undefined };
    const cache = {
      getOrSet: jest.fn(
        (_g: string, _k: unknown[], _ttl: number, load: () => unknown) =>
          load(),
      ),
    };
    const invalidator = { sites: jest.fn() };
    const revalidation = { revalidateSlug: jest.fn() };
    const service = new SiteService(
      siteRepository as never,
      businessRepository as never,
      pageRepository as never,
      componentRepository as never,
      config as never,
      cache as never,
      invalidator as never,
      revalidation as never,
    );
    return {
      service,
      siteRepository,
      businessRepository,
      pageRepository,
      invalidator,
      revalidation,
    };
  }

  describe('createForBusiness', () => {
    it('slug único a partir do nome, página "home" como índice', async () => {
      const taken = new Set(['doceria']);
      const manager = {
        existsBy: jest.fn((_e: unknown, { slug }: { slug: string }) =>
          Promise.resolve(taken.has(slug)),
        ),
        create: jest.fn((_e: unknown, x: object) => x),
        save: jest.fn((x: object) => Promise.resolve({ id: 'new', ...x })),
        update: jest.fn(),
      };
      const { service } = make();
      const site = await service.createForBusiness(
        { id: 'b1', name: 'Doceria' },
        manager as never,
      );
      expect(site).toMatchObject({ slug: 'doceria-2', type: TypeSite.SKETCH });
      expect(manager.create).toHaveBeenCalledWith(
        Page,
        expect.objectContaining({ slug: 'home', type: TypePage.CUSTOMER_VIEW }),
      );
      expect(manager.update).toHaveBeenCalledWith(Site, 'new', {
        index: expect.objectContaining({ slug: 'home' }) as unknown,
      });
    });
  });

  it('create: negócio inexistente 404, negócio com site 409', async () => {
    const { service, businessRepository, siteRepository } = make();
    businessRepository.findOne.mockResolvedValueOnce(null);
    await expect(service.create({ businessId: 'x' } as never)).rejects.toThrow(
      NotFoundException,
    );
    businessRepository.findOne.mockResolvedValueOnce({ id: 'b1', name: 'L' });
    siteRepository.existsBy.mockResolvedValueOnce(true);
    await expect(service.create({ businessId: 'b1' } as never)).rejects.toThrow(
      ConflictException,
    );
  });

  describe('renderPublic', () => {
    const site = (status = Status.ACTIVE) => ({
      id: 's1',
      slug: 'doceria',
      name: 'Doceria',
      url: 'http://x/doceria',
      index: { id: 'home' },
      business: {
        id: 'b1',
        name: 'Doceria',
        status,
        address: { city: 'Recife', state: 'PE' },
        categories: [{ name: 'Doces' }],
      },
    });
    const pages = [
      {
        id: 'home',
        title: 'Home',
        slug: 'home',
        status: StatusPage.VISIBLE,
        type: TypePage.CUSTOMER_VIEW,
      },
      {
        id: 'oculta',
        title: 'Oculta',
        slug: 'oculta',
        status: StatusPage.NOT_VISIBLE,
        type: TypePage.CUSTOMER_VIEW,
      },
      {
        id: 'contato',
        title: 'Contato',
        slug: 'contato',
        status: StatusPage.VISIBLE,
        type: TypePage.CUSTOMER_VIEW,
      },
    ];

    function withSite(s: object | null) {
      const ctx = make();
      ctx.siteRepository.findOne.mockResolvedValue(s ? { id: 's1' } : null);
      ctx.siteRepository.find.mockResolvedValue(s ? [s] : []);
      ctx.pageRepository.find.mockResolvedValue(pages.map((p) => ({ ...p })));
      return ctx;
    }

    it('monta a página inicial com o menu só de páginas visíveis', async () => {
      const { service } = withSite(site());
      const res = await service.renderPublic('doceria');
      expect(res.page).toMatchObject({ id: 'home', isIndex: true });
      expect(res.pages.map((p) => p.slug)).toEqual(['home', 'contato']);
      expect(res.site.business).toMatchObject({
        city: 'Recife',
        categories: ['Doces'],
      });
      expect(res.indexable).toBe(true);
    });

    it('slug desconhecido, loja não aprovada e página oculta são 404', async () => {
      await expect(withSite(null).service.renderPublic('nada')).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        withSite(site(Status.UNDER_ANALYSIS)).service.renderPublic('doceria'),
      ).rejects.toThrow('Site não encontrado');
      await expect(
        withSite(site()).service.renderPublic('doceria', 'oculta'),
      ).rejects.toThrow('Página não encontrada');
    });
  });

  describe('updateSlug', () => {
    it('formato inválido ou reservado é 400', async () => {
      const { service } = make();
      await expect(service.updateSlug('s1', 'Com Espaço')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.updateSlug('s1', 'home')).rejects.toThrow(
        'reservado',
      );
    });

    it('em uso é 409; trocar revalida o slug antigo', async () => {
      const { service, siteRepository, revalidation, invalidator } = make();
      siteRepository.findOne.mockResolvedValue({ id: 's1', slug: 'antigo' });
      siteRepository.existsBy.mockResolvedValueOnce(true);
      await expect(service.updateSlug('s1', 'ocupado')).rejects.toThrow(
        ConflictException,
      );

      await service.updateSlug('s1', 'novo');
      expect(siteRepository.update).toHaveBeenCalledWith('s1', {
        slug: 'novo',
      });
      expect(invalidator.sites).toHaveBeenCalledWith(['s1'], true);
      expect(revalidation.revalidateSlug).toHaveBeenCalledWith('antigo');
    });
  });
});
