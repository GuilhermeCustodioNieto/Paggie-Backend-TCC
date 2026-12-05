import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CacheService } from './cache.service';
import { CacheGroups } from './cache-keys';

export type SiteChangeListener = (siteIds: string[]) => Promise<void> | void;

/**
 * Invalida o que o público vê quando o conteúdo muda. Resolve o site a
 * partir da página/negócio com consultas parametrizadas. Ouvintes
 * (revalidação ISR do Next, E2.2) são avisados dos sites alterados.
 * Nunca lança: falha de invalidação não pode quebrar a escrita.
 */
@Injectable()
export class ContentInvalidator {
  private readonly listeners: SiteChangeListener[] = [];

  constructor(
    private readonly cache: CacheService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  onSiteChange(listener: SiteChangeListener): void {
    this.listeners.push(listener);
  }

  async sites(siteIds: (string | null | undefined)[], slugChanged = false) {
    const ids = [...new Set(siteIds.filter((id): id is string => !!id))];
    const groups = [
      ...ids.map(CacheGroups.site),
      CacheGroups.storefront(),
      ...(slugChanged ? [CacheGroups.siteSlugs()] : []),
    ];
    await this.cache.invalidate(...groups);
    await Promise.allSettled(this.listeners.map((listen) => listen(ids)));
  }

  async siteOfPage(pageId: string) {
    const rows = await this.safeQuery<{ site_id: string }>(
      'SELECT "siteId" AS site_id FROM tb_page WHERE id = $1',
      [pageId],
    );
    await this.sites(rows.map((r) => r.site_id));
  }

  async siteOfComponentData(componentDataId: string) {
    const rows = await this.safeQuery<{ site_id: string }>(
      `SELECT p."siteId" AS site_id
         FROM component_data d
         JOIN component c ON c.id = d."componentId"
         JOIN tb_page p ON p.id = c."pageId"
        WHERE d.id = $1`,
      [componentDataId],
    );
    await this.sites(rows.map((r) => r.site_id));
  }

  /** Negócio mudou (nome, logo, status...): o site dele e a vitrine. */
  async siteOfBusiness(businessId: string, slugChanged = false) {
    const rows = await this.safeQuery<{ id: string }>(
      'SELECT id FROM tb_site WHERE "businessId" = $1',
      [businessId],
    );
    await this.sites(
      rows.map((r) => r.id),
      slugChanged,
    );
  }

  /** Produtos (preço, estoque, imagens) de um ou mais negócios. */
  async products(businessIds: (string | null | undefined)[]) {
    const ids = [...new Set(businessIds.filter((id): id is string => !!id))];
    await this.cache.invalidate(...ids.map(CacheGroups.businessProducts));
    // Componentes de vitrine dos sites mostram produtos.
    for (const id of ids) await this.siteOfBusiness(id);
  }

  async productsById(productIds: string[]) {
    if (productIds.length === 0) return;
    await this.cache.invalidate(...productIds.map(CacheGroups.product));
    const rows = await this.safeQuery<{ business_id: string }>(
      'SELECT DISTINCT "businessId" AS business_id FROM tb_products WHERE id = ANY($1::uuid[])',
      [productIds],
    );
    await this.products(rows.map((r) => r.business_id));
  }

  private async safeQuery<T>(sql: string, params: unknown[]): Promise<T[]> {
    try {
      return await this.dataSource.query<T[]>(sql, params);
    } catch {
      return [];
    }
  }
}
