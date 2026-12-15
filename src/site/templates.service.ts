import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In } from 'typeorm';
import { Site } from './entities/site.entity';
import { TypeSite } from './entities/TypeSite';
import { Page } from '../pages/entities/page.entity';
import { TypePage } from '../pages/entities/TypePage';
import { Component } from '../components/entities/component.entity';
import { ComponentData } from '../component-data/entities/component-data.entity';
import { ImageService } from '../storage/image.service';
import { PlanLimitsService } from '../plans/plan-limits.service';
import { ContentInvalidator } from '../cache/content-invalidator';

export interface TemplateSummary {
  id: string;
  name: string;
  pages: number;
  /** Liberado pelo plano do vendedor (os N primeiros do catálogo). */
  available: boolean;
}

/**
 * Templates do TCC: sites marcados como TEMPLATE pelo admin. O plano libera
 * os N primeiros do catálogo (ordem por nome); aplicar faz uma cópia
 * profunda — páginas, componentes e imagens (novas chaves, para apagar um
 * não estragar o outro). Produtos ligados aos componentes não são copiados.
 */
@Injectable()
export class TemplatesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly images: ImageService,
    private readonly limits: PlanLimitsService,
    private readonly invalidator: ContentInvalidator,
  ) {}

  private catalog(): Promise<Site[]> {
    return this.dataSource.getRepository(Site).find({
      where: { type: TypeSite.TEMPLATE },
      relations: { pages: true },
      select: { id: true, name: true, pages: { id: true, type: true } },
      order: { name: 'ASC', id: 'ASC' },
    });
  }

  async list(userId: string, admin: boolean): Promise<TemplateSummary[]> {
    const [templates, limits] = await Promise.all([
      this.catalog(),
      admin ? null : this.limits.forUser(userId),
    ]);
    return templates.map((t, i) => ({
      id: t.id,
      name: t.name,
      pages: t.pages.filter((p) => p.type === TypePage.CUSTOMER_VIEW).length,
      available:
        admin ||
        limits?.templatesLimit === null ||
        i < (limits?.templatesLimit ?? 0),
    }));
  }

  async assertExists(templateId: string): Promise<void> {
    const exists = await this.dataSource
      .getRepository(Site)
      .existsBy({ id: templateId, type: TypeSite.TEMPLATE });
    if (!exists) throw new NotFoundException('Template não encontrado');
  }

  /** Substitui as páginas do site pelas do template. */
  async apply(
    siteId: string,
    templateId: string,
    userId: string,
    admin: boolean,
  ): Promise<void> {
    const summary = (await this.list(userId, admin)).find(
      (t) => t.id === templateId,
    );
    if (!summary) throw new NotFoundException('Template não encontrado');
    if (!summary.available) {
      throw new ForbiddenException({
        message:
          'Este template não está incluído no seu plano. Faça upgrade para usá-lo.',
        code: 'PLAN_LIMIT',
      });
    }

    const pages = await this.dataSource.getRepository(Page).find({
      where: { site: { id: templateId } },
      relations: { components: { data: true } },
    });
    await this.assertFits(siteId, pages);

    const template = await this.dataSource.getRepository(Site).findOneOrFail({
      where: { id: templateId },
      relations: { index: true },
    });

    // Imagens duplicadas antes da transação (rede fora do lock).
    const imageCopies = new Map<string, string | null>();
    for (const page of pages) {
      for (const c of page.components) {
        if (c.data?.imageKey) {
          imageCopies.set(
            c.data.id,
            await this.images.duplicate(c.data.imageKey),
          );
        }
      }
    }

    let obsolete: (string | null)[] = [];
    try {
      obsolete = await this.dataSource.transaction((manager) =>
        this.replacePages(
          manager,
          siteId,
          pages,
          template.index?.id,
          imageCopies,
        ),
      );
    } catch (error) {
      for (const key of imageCopies.values()) await this.images.remove(key);
      throw error;
    }
    for (const key of obsolete) await this.images.remove(key);
    await this.invalidator.sites([siteId]);
  }

  private async assertFits(siteId: string, pages: Page[]): Promise<void> {
    const limits = await this.limits.forSite(siteId);
    const customer = pages.filter((p) => p.type === TypePage.CUSTOMER_VIEW);
    if (limits.pagesLimit !== null && customer.length > limits.pagesLimit) {
      throw new ForbiddenException({
        message: `O template tem ${customer.length} páginas; o ${limits.plan} permite ${limits.pagesLimit}.`,
        code: 'PLAN_LIMIT',
        limits,
      });
    }
    // Limite de tipos de componente por página (ver PlanLimits).
    const biggest = Math.max(
      0,
      ...pages.map(
        (p) => new Set(p.components.map((c) => c.componentName)).size,
      ),
    );
    if (limits.componentsLimit !== null && biggest > limits.componentsLimit) {
      throw new ForbiddenException({
        message: `O template usa ${biggest} tipos de componente numa página; o ${limits.plan} permite ${limits.componentsLimit}.`,
        code: 'PLAN_LIMIT',
        limits,
      });
    }
  }

  private async replacePages(
    manager: EntityManager,
    siteId: string,
    pages: Page[],
    templateIndexId: string | undefined,
    imageCopies: Map<string, string | null>,
  ): Promise<(string | null)[]> {
    // Chaves das imagens que vão sumir com as páginas antigas.
    const oldPages = await manager.find(Page, {
      where: { site: { id: siteId } },
      relations: { components: { data: true } },
    });
    const obsolete = oldPages.flatMap((p) =>
      p.components.map((c) => c.data?.imageKey ?? null),
    );
    await manager.update(Site, siteId, { index: null as unknown as Page });
    if (oldPages.length) {
      await manager.delete(Page, { id: In(oldPages.map((p) => p.id)) });
    }

    let newIndex: Page | undefined;
    for (const source of pages) {
      const page = await manager.save(
        manager.create(Page, {
          title: source.title,
          slug: source.slug,
          status: source.status,
          type: source.type,
          site: { id: siteId } as Site,
        }),
      );
      if (source.id === templateIndexId) newIndex = page;

      const ids = new Map(source.components.map((c) => [c.id, randomUUID()]));
      for (const c of source.components) {
        await manager.insert(Component, {
          id: ids.get(c.id),
          parentId: c.parentId ? (ids.get(c.parentId) ?? null) : null,
          componentName: c.componentName,
          x: c.x,
          y: c.y,
          width: c.width,
          height: c.height,
          props: c.props,
          pageId: page.id,
        });
        if (c.data) {
          await manager.save(
            manager.create(ComponentData, {
              id: randomUUID(),
              type: c.data.type,
              imageKey: imageCopies.get(c.data.id) ?? null,
              component: { id: ids.get(c.id) } as Component,
              products: [],
            }),
          );
        }
      }
    }
    if (newIndex) await manager.update(Site, siteId, { index: newIndex });
    return obsolete;
  }
}
