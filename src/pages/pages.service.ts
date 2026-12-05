import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { CreatePageDto } from './dto/create-page.dto';
import { UpdatePageDto } from './dto/update-page.dto';
import { Page } from './entities/page.entity';
import { TypePage } from './entities/TypePage';
import { Site } from '../site/entities/site.entity';
import { COMPONENT_RELATIONS } from '../components/components.service';
import { uniqueSlug } from '../site/slug';
import { ContentInvalidator } from '../cache/content-invalidator';
import { PlanLimitsService } from '../plans/plan-limits.service';

@Injectable()
export class PagesService {
  constructor(
    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,
    private readonly invalidator: ContentInvalidator,
    private readonly limits: PlanLimitsService,
  ) {}

  /** Slug da página único dentro do site (antes todas viravam "site.html"). */
  private pageSlug(siteId: string, title: string, exceptId?: string) {
    return uniqueSlug(
      title,
      (slug) =>
        this.pageRepository.existsBy({
          slug,
          site: { id: siteId },
          ...(exceptId ? { id: Not(exceptId) } : {}),
        }),
      'pagina',
    );
  }

  async create(createPageDto: CreatePageDto) {
    const { siteId, ...fields } = createPageDto;
    if ((fields.type ?? TypePage.CUSTOMER_VIEW) === TypePage.CUSTOMER_VIEW) {
      await this.limits.assertCanAddPage(siteId);
    }
    const page = this.pageRepository.create({
      ...fields,
      // antes o siteId era ignorado e a página ficava órfã
      site: { id: siteId } as Site,
      slug: await this.pageSlug(siteId, fields.title),
    });
    const saved = await this.pageRepository.save(page);
    await this.invalidator.sites([siteId]);
    return this.findOne(saved.id);
  }

  /** Páginas de um site, com componentes (uma consulta, sem N+1) [E1.6]. */
  async findAll(siteId?: string) {
    return this.pageRepository.find({
      where: siteId ? { site: { id: siteId } } : {},
      relations: { components: COMPONENT_RELATIONS },
      order: { title: 'ASC' },
    });
  }

  async findOne(id: string) {
    const page = await this.pageRepository.findOne({
      where: { id },
      relations: { components: COMPONENT_RELATIONS, site: true },
    });
    if (!page) throw new NotFoundException('Página não encontrada');
    return page;
  }

  async findByType(type: TypePage) {
    const page = await this.pageRepository.findOne({ where: { type } });
    if (!page) throw new NotFoundException('Página não encontrada');
    return page;
  }

  async update(id: string, updatePageDto: UpdatePageDto) {
    const page = await this.pageRepository.findOne({
      where: { id },
      relations: { site: true },
    });
    if (!page)
      throw new NotFoundException(`Página com ID ${id} não encontrada`);

    // A página não muda de site; o slug acompanha o título.
    const { siteId: _siteId, ...fields } = updatePageDto;
    void _siteId;
    Object.assign(page, fields);
    if (fields.title && page.site) {
      page.slug =
        page.slug === 'home'
          ? page.slug
          : await this.pageSlug(page.site.id, fields.title, page.id);
    }
    await this.pageRepository.save(page);
    await this.invalidator.sites([page.site?.id]);
    return this.findOne(id);
  }

  async remove(id: string) {
    const page = await this.pageRepository.findOne({
      where: { id },
      relations: { site: true },
    });
    if (!page) throw new NotFoundException('Página não encontrada');
    const siteId = page.site?.id;
    const removed = await this.pageRepository.remove(page);
    await this.invalidator.sites([siteId]);
    return removed;
  }
}
