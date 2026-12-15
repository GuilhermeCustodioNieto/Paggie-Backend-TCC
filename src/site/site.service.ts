import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { Site } from './entities/site.entity';
import { TypeSite } from './entities/TypeSite';
import { Business } from '../business/entities/business.entity';
import { Page } from '../pages/entities/page.entity';
import { StatusPage } from '../pages/entities/StatusPage';
import { TypePage } from '../pages/entities/TypePage';
import { Component } from '../components/entities/component.entity';
import { COMPONENT_RELATIONS } from '../components/components.service';
import { Status } from '../user/entities/status';
import {
  paginated,
  Paginated,
  PaginationQueryDto,
  skipOf,
} from '../common/pagination';
import { configureSiteUrls, siteUrl } from './site-url';
import { slugProblem, uniqueSlug } from './slug';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';
import { ContentInvalidator } from '../cache/content-invalidator';
import { RevalidationService } from './revalidation.service';

/** Página pronta para o render público (SSR) [F01]. */
export interface PublicPage {
  site: {
    id: string;
    slug: string;
    name: string;
    url: string;
    business: {
      id: string;
      name: string;
      description: string | null;
      logoUrl: string | null;
      bannerUrl: string | null;
      city: string | null;
      state: string | null;
      categories: string[];
    };
  };
  page: {
    id: string;
    title: string;
    slug: string | null;
    url: string;
    isIndex: boolean;
    components: Component[];
  };
  /** Páginas visíveis, para o menu de navegação. */
  pages: { id: string; title: string; slug: string | null; isIndex: boolean }[];
  /**
   * false na pré-visualização de template (o front marca `noindex`). Sites
   * de loja não aprovada nem chegam aqui (404).
   */
  indexable: boolean;
  updatedAt: string | null;
}

/** Render público: invalidado em toda edição; o TTL é só uma rede de segurança. */
const RENDER_TTL = 600;

const isPublicPage = (page: Page) =>
  page.type === TypePage.CUSTOMER_VIEW &&
  page.status !== StatusPage.NOT_VISIBLE;

@Injectable()
export class SiteService {
  constructor(
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,

    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,

    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,

    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,

    config: ConfigService,
    private readonly cache: CacheService,
    private readonly invalidator: ContentInvalidator,
    private readonly revalidation: RevalidationService,
  ) {
    configureSiteUrls({
      baseUrl: config.get<string>('HOST') ?? config.get<string>('SITE_HOST'),
      rootDomain: config.get<string>('SITES_ROOT_DOMAIN'),
    });
  }

  /**
   * Cria o site (rascunho) com a página inicial. Usado na criação do negócio
   * e em `POST /site`. Slug único derivado do nome [B04].
   */
  async createForBusiness(
    business: Pick<Business, 'id' | 'name'>,
    manager: EntityManager = this.siteRepository.manager,
  ): Promise<Site> {
    const slug = await uniqueSlug(business.name, (candidate) =>
      manager.existsBy(Site, { slug: candidate }),
    );
    const site = await manager.save(
      manager.create(Site, {
        slug,
        name: business.name,
        type: TypeSite.SKETCH,
        business: { id: business.id } as Business,
      }),
    );
    const home = await manager.save(
      manager.create(Page, {
        title: 'Home',
        slug: 'home',
        status: StatusPage.SKETCH,
        type: TypePage.CUSTOMER_VIEW,
        site,
      }),
    );
    await manager.update(Site, site.id, { index: home });
    return site;
  }

  async create(dto: CreateSiteDto) {
    const business = await this.businessRepository.findOne({
      where: { id: dto.businessId },
      select: { id: true, name: true },
    });
    if (!business) throw new NotFoundException('Negócio não encontrado');
    if (await this.siteRepository.existsBy({ business: { id: business.id } })) {
      throw new ConflictException('Este negócio já tem um site');
    }
    const site = await this.createForBusiness(business);
    if (dto.type && dto.type !== TypeSite.SKETCH) {
      await this.siteRepository.update(site.id, { type: dto.type });
    }
    return this.findOne(site.id);
  }

  /** Lista para o painel admin: sem páginas nem componentes [B11, E1.6]. */
  async findAll(query: PaginationQueryDto): Promise<Paginated<Site>> {
    const [sites, total] = await this.siteRepository.findAndCount({
      relations: { business: true },
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        business: { id: true, name: true, status: true },
      },
      order: { name: 'ASC' },
      skip: skipOf(query),
      take: query.limit,
    });
    return paginated(sites, total, query);
  }

  /** Tabela do painel admin (formato já usado pelo front). */
  async findAllOptimized(query: PaginationQueryDto) {
    const [sites, total] = await this.siteRepository.findAndCount({
      order: { slug: 'ASC' },
      skip: skipOf(query),
      take: query.limit,
      relations: { business: { seller: { user: true } } },
      select: {
        id: true,
        slug: true,
        type: true,
        business: {
          id: true,
          name: true,
          description: true,
          logoKey: true,
          seller: { id: true, user: { id: true, name: true } },
        },
      },
    });

    const status = (type: TypeSite) =>
      type === TypeSite.POSTED_PAGE
        ? 'Visível'
        : type === TypeSite.TEMPLATE
          ? 'Não visível'
          : 'Rascunho';

    const rows = sites.map((s) => ({
      id: s.id,
      slug: s.slug,
      url: s.url,
      status: status(s.type),
      tipo: s.type === TypeSite.SKETCH ? 'Rascunho' : 'Publicado',
      negocio: s.business?.name ?? '—',
      usuario: s.business?.seller?.user?.name ?? 'Desconhecido',
      logoUrl: s.business?.logoUrl ?? null,
      descricao: s.business?.description ?? '',
    }));
    return paginated(rows, total, query);
  }

  /** Site completo para o editor do dono (todas as páginas, inclusive rascunho). */
  async findOne(id: string): Promise<Site> {
    const site = await this.siteRepository.findOne({
      where: { id },
      relations: {
        index: { components: COMPONENT_RELATIONS },
        pages: { components: COMPONENT_RELATIONS },
        business: true,
      },
    });
    if (!site) throw new NotFoundException('Site não encontrado');
    return site;
  }

  /**
   * Render público por slug: só site publicado, página de cliente e não
   * oculta. Corrige o render antigo, que pedia a relação inexistente
   * `sections` e ignorava o tipo do site [B03].
   */
  async renderPublic(slug: string, pageSlug?: string): Promise<PublicPage> {
    const siteId = await this.cache.getOrSet(
      CacheGroups.siteSlugs(),
      [slug],
      RENDER_TTL,
      async () =>
        (
          await this.siteRepository.findOne({
            where: { slug },
            select: { id: true },
          })
        )?.id ?? null,
    );
    if (!siteId) throw new NotFoundException('Site não encontrado');
    return this.cache.getOrSet(
      CacheGroups.site(siteId),
      ['render', pageSlug ?? ''],
      RENDER_TTL,
      () => this.queryPublic(siteId, pageSlug),
    );
  }

  /** Pré-visualização de template para vendedores (sem cache, sem status do negócio). */
  renderTemplate(templateId: string, pageSlug?: string): Promise<PublicPage> {
    return this.queryPublic(templateId, pageSlug, TypeSite.TEMPLATE);
  }

  private async queryPublic(
    siteId: string,
    pageSlug?: string,
    type: TypeSite = TypeSite.POSTED_PAGE,
  ): Promise<PublicPage> {
    // find (sem LIMIT) evita o "SELECT DISTINCT" extra que o findOne faz
    // quando há joins; páginas e componentes vêm em consultas próprias [E1.6].
    const [site] = await this.siteRepository.find({
      where: { id: siteId, type },
      relations: { index: true, business: { address: true, categories: true } },
    });
    if (
      !site ||
      // Só loja aprovada (ACTIVE) é pública — igual à vitrine.
      (type === TypeSite.POSTED_PAGE && site.business.status !== Status.ACTIVE)
    ) {
      throw new NotFoundException('Site não encontrado');
    }

    site.pages = await this.pageRepository.find({
      where: { site: { id: site.id } },
      select: { id: true, title: true, slug: true, status: true, type: true },
      order: { title: 'ASC' },
    });
    const visible = site.pages.filter(isPublicPage);
    const target = pageSlug
      ? visible.find((p) => p.slug === pageSlug)
      : (visible.find((p) => p.id === site.index?.id) ?? visible[0]);
    if (!target) throw new NotFoundException('Página não encontrada');

    const page = target;
    page.components = await this.componentRepository.find({
      where: { pageId: target.id },
      relations: COMPONENT_RELATIONS,
      order: { y: 'ASC', x: 'ASC' },
    });
    const isIndex = (p: Page) => p.id === site.index?.id;

    return {
      site: {
        id: site.id,
        slug: site.slug,
        name: site.name,
        url: site.url,
        business: {
          id: site.business.id,
          name: site.business.name,
          description: site.business.description ?? null,
          logoUrl: site.business.logoUrl,
          bannerUrl: site.business.bannerUrl,
          city: site.business.address?.city ?? null,
          state: site.business.address?.state ?? null,
          categories: (site.business.categories ?? []).map((c) => c.name),
        },
      },
      page: {
        id: page.id,
        title: page.title,
        slug: page.slug,
        url: siteUrl(site.slug, isIndex(page) ? null : page.slug),
        isIndex: isIndex(page),
        components: page.components,
      },
      pages: visible.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        isIndex: isIndex(p),
      })),
      indexable: type === TypeSite.POSTED_PAGE,
      updatedAt: null,
    };
  }

  /** Sites publicados (para o sitemap) [E2.4]. */
  listPublished(): Promise<{ slug: string; url: string; pages: string[] }[]> {
    return this.cache.getOrSet(
      CacheGroups.storefront(),
      ['published-sites'],
      RENDER_TTL,
      () => this.queryPublished(),
    );
  }

  private async queryPublished(): Promise<
    { slug: string; url: string; pages: string[] }[]
  > {
    const sites = await this.siteRepository.find({
      where: {
        type: TypeSite.POSTED_PAGE,
        business: { status: Status.ACTIVE },
      },
      relations: { pages: true, index: true, business: true },
      select: {
        id: true,
        slug: true,
        index: { id: true },
        pages: { id: true, slug: true, status: true, type: true },
        business: { id: true, status: true },
      },
    });
    return sites.map((s) => ({
      slug: s.slug,
      url: s.url,
      pages: s.pages
        .filter((p) => isPublicPage(p) && p.id !== s.index?.id && p.slug)
        .map((p) => p.slug),
    }));
  }

  /** Troca o endereço do site (formato, reservados e unicidade) [E2.1]. */
  async updateSlug(id: string, slug: string): Promise<Site> {
    const problem = slugProblem(slug);
    if (problem) throw new BadRequestException(problem);
    const site = await this.siteRepository.findOne({ where: { id } });
    if (!site) throw new NotFoundException('Site não encontrado');
    if (site.slug === slug) return site;
    if (await this.siteRepository.existsBy({ slug })) {
      throw new ConflictException('Este endereço já está em uso');
    }
    await this.siteRepository.update(id, { slug });
    await this.invalidator.sites([id], true);
    await this.revalidation.revalidateSlug(site.slug);
    return this.siteRepository.findOneOrFail({ where: { id } });
  }

  async slugAvailable(
    slug: string,
  ): Promise<{ available: boolean; reason: string | null }> {
    const problem = slugProblem(slug);
    if (problem) return { available: false, reason: problem };
    const taken = await this.siteRepository.existsBy({ slug });
    return {
      available: !taken,
      reason: taken ? 'Este endereço já está em uso' : null,
    };
  }

  async update(id: string, dto: UpdateSiteDto): Promise<Site> {
    const site = await this.siteRepository.findOne({ where: { id } });
    if (!site) throw new NotFoundException('Site não encontrado');
    // O negócio do site não muda depois de criado.
    if (dto.type) await this.siteRepository.update(id, { type: dto.type });
    await this.invalidator.sites([id]);
    return this.siteRepository.findOneOrFail({ where: { id } });
  }

  async remove(id: string) {
    const site = await this.siteRepository.findOne({ where: { id } });
    if (!site) throw new NotFoundException('Site não encontrado');
    const result = await this.siteRepository.delete(id);
    await this.invalidator.sites([id], true);
    await this.revalidation.revalidateSlug(site.slug);
    return result;
  }
}
