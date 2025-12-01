import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Site } from './entities/site.entity';
import { Business } from 'src/business/entities/business.entity';
import { Page } from 'src/pages/entities/page.entity';
import { ConfigService } from '@nestjs/config';
import { StatusPage } from 'src/pages/entities/StatusPage';
import { TypePage } from 'src/pages/entities/TypePage';

@Injectable()
export class SiteService {
  constructor(
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,

    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,

    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,

    private readonly configService: ConfigService,
  ) {}

  async convertImages(site: any): Promise<any> {
    if (!site) return site;

    const convertComponent = (component: any) => {
      if (!component?.data) return component;

      if (component.data.image) {
        component.data.imageBase64 = `data:image/jpeg;base64,${component.data.image.toString(
          'base64',
        )}`;

        delete component.data.image;
      }

      if (component.data.products?.length) {
        component.data.products = component.data.products.map((product) => {
          if (!product.images) return product;

          const convertedImages = product.images.map((img: any) => {
            const clone = { ...img };

            if (clone.image) {
              clone.imageBase64 = `data:image/jpeg;base64,${clone.image.toString(
                'base64',
              )}`;
              delete clone.image;
            }

            return clone;
          });

          return { ...product, images: convertedImages };
        });
      }

      return component;
    };

    if (site.index?.components) {
      site.index.components = site.index.components.map(convertComponent);
    }

    if (site.pages) {
      site.pages = site.pages.map((page: any) => {
        if (page.components) {
          page.components = page.components.map(convertComponent);
        }
        return page;
      });
    }

    return site;
  }

  async convertMany(sites: any[]) {
    return Promise.all(sites.map((s) => this.convertImages(s)));
  }

  private sanitizeBusiness(business: any) {
    if (!business) return business;

    const { banner, logo, ...safeBusiness } = business;
    return safeBusiness;
  }

  private sanitizeSite(site: any) {
    if (!site) return site;

    const { index, pages, ...safeSite } = site;
    return safeSite;
  }

  async create(createSiteDto: CreateSiteDto) {
    const business = await this.businessRepository.findOne({
      where: { id: createSiteDto.businessId },
    });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const HOST =
      this.configService.get<string>('HOST') ?? 'http://localhost:3000';
    const url = `${HOST}/${business.name.toLowerCase()}`;

    const site = this.siteRepository.create({
      ...createSiteDto,
      business,
      url,
      pages: [],
    });

    const savedSite = await this.siteRepository.save(site);

    const indexPage = this.pageRepository.create({
      title: 'Home',
      status: StatusPage.SKETCH,
      site: savedSite,
    });

    const savedIndex = await this.pageRepository.save(indexPage);

    savedSite.index = savedIndex;
    savedSite.pages.push(savedIndex);

    await this.siteRepository.save(savedSite);

    const result = await this.siteRepository.findOne({
      where: { id: savedSite.id },
      relations: ['business', 'index', 'pages'],
    });

    if (!result) {
      throw new NotFoundException('Site não encontrado');
    }

    return this.convertImages(result);
  }

  async findAll() {
    try {
      let sites = await this.siteRepository.find({
        relations: [
          'index',
          'pages',
          'index.components',
          'pages.components',
          'pages.components.data',
          'index.components.data',
          'business',
          'business.seller.user',
        ],
      });

      sites = sites.map((site) => ({
        ...site,
        business: this.sanitizeBusiness(site.business),
      }));

      return this.convertMany(sites);
    } catch (e) {
      console.log(e);
    }
  }
  async findAllOptimized() {
    try {
      const sites = await this.siteRepository.find({
        relations: ['business', 'business.seller.user'],
        select: {
          id: true,
          url: true,
          type: true,

          business: {
            name: true,
            description: true,
            logo: true,
            seller: {
              user: {
                name: true,
              },
            },
          },
        },
      });

      // Função para mapear o type do backend para o "status" exibido no front
      const mapStatus = (
        type: string,
      ): 'Visível' | 'Não visível' | 'Rascunho' => {
        switch (type) {
          case 'PAGINA_POSTADA':
            return 'Visível';
          case 'TEMPLATE':
            return 'Não visível';
          default:
            return 'Rascunho';
        }
      };

      return sites.map((s) => ({
        id: s.id,
        url: s.url,

        // Status que aparece na coluna da tabela
        status: mapStatus(s.type),

        // Tipo: publicado ou rascunho
        tipo: s.type === 'RASCUNHO' ? 'Rascunho' : 'Publicado',

        negocio: s.business?.name ?? '—',
        usuario: s.business?.seller?.user?.name ?? 'Desconhecido',
        logo: s.business?.logo ?? null,
        descricao: s.business?.description ?? '',
      }));
    } catch (e) {
      console.log(e);
      throw e;
    }
  }

  async findOne(id: string) {
    const site = await this.siteRepository.findOne({
      where: { id },
      relations: [
        'index',
        'pages',
        'index.components',
        'pages.components',
        'pages.components.data',
        'index.components.data',
        'business',
      ],
    });

    if (!site) throw new NotFoundException('Site não encontrado');

    site.business.logo = undefined;
    site.business.banner = undefined;

    return this.convertImages(site);
  }

  async findOneByName(name: string) {
    const site = await this.siteRepository.findOne({
      where: { name },
      relations: [
        'index',
        'pages',
        'index.components',
        'pages.components',
        `pages.components.data`,
        `pages.components.data.products`,
        `index.components.data`,
        `index.components.data.products`,
      ],
    });

    if (!site) throw new NotFoundException('Site não encontrado');

    return this.convertImages(site);
  }

  async renderSite(fullUrl: string) {
    const urlParts = fullUrl.split('/').filter(Boolean);
    const baseUrl = `${urlParts[0]}//${urlParts[1]}`;
    const siteSlug = urlParts[2];
    const pageSlug = urlParts[3] || null;

    const site = await this.siteRepository.findOne({
      where: { url: `${baseUrl}/${siteSlug}` },
      relations: ['pages', 'index'],
    });

    if (!site) throw new NotFoundException('Site não encontrado');

    let page: Page | null = null;

    if (!pageSlug) {
      page = site.index;
    } else {
      page = await this.pageRepository.findOne({
        where: { site: { id: site.id }, slug: pageSlug },
        relations: [
          'sections',
          'sections.components',
          'sections.components.childrenComponents',
        ],
      });
    }

    if (!page) throw new NotFoundException('Página não encontrada');

    if (
      page.type !== TypePage.CUSTOMER_VIEW ||
      page.status !== StatusPage.VISIBLE
    ) {
      throw new NotFoundException(
        'Página não disponível para visualização pública',
      );
    }

    return this.convertImages({
      site: {
        id: site.id,
        name: site.business?.name,
        url: site.url,
      },
      page,
    } as any);
  }

  async update(id: string, updateSiteDto: UpdateSiteDto) {
    const site = await this.findOne(id);
    if (!site) throw new NotFoundException('Site não encontrado');

    this.siteRepository.merge(site, updateSiteDto);
    return this.convertImages(await this.siteRepository.save(site));
  }

  async remove(id: string) {
    const site = await this.findOne(id);
    if (!site) throw new NotFoundException('Site não encontrado');

    return this.siteRepository.delete(id);
  }
}
