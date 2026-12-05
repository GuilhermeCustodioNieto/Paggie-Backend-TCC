import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DEFAULT_PLAN_NAME } from '../database/seed-data';

export interface PlanLimits {
  plan: string;
  /** Páginas de cliente por site; null = ilimitado. */
  pagesLimit: number | null;
  /** Componentes por página; null = ilimitado. */
  componentsLimit: number | null;
  /** Quantos templates do catálogo o plano libera; null = todos. */
  templatesLimit: number | null;
}

interface LimitsRow {
  name: string | null;
  pagesLimit: number | null;
  componentsLimit: number | null;
  templatesLimit: number | null;
}

/**
 * Limites do plano do vendedor aplicados no back [B10]. Vendedor sem plano
 * (plano removido) cai no plano gratuito. Um site que já passou do limite
 * (ex.: após downgrade) continua salvando, desde que não cresça.
 */
@Injectable()
export class PlanLimitsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async forSite(siteId: string): Promise<PlanLimits> {
    const rows = await this.dataSource.query<LimitsRow[]>(
      `SELECT p.name, p."pagesLimit", p."componentsLimit", p."templatesLimit"
         FROM tb_site s
         JOIN tb_business b ON b.id = s."businessId"
         JOIN tb_sellers se ON se.id = b.seller_id
         LEFT JOIN tb_plans p ON p.id = se.plan_id
        WHERE s.id = $1`,
      [siteId],
    );
    return this.withDefault(rows[0]);
  }

  async forUser(userId: string): Promise<PlanLimits> {
    const rows = await this.dataSource.query<LimitsRow[]>(
      `SELECT p.name, p."pagesLimit", p."componentsLimit", p."templatesLimit"
         FROM tb_sellers se LEFT JOIN tb_plans p ON p.id = se.plan_id
        WHERE se.user_id = $1`,
      [userId],
    );
    return this.withDefault(rows[0]);
  }

  async assertCanAddPage(siteId: string): Promise<void> {
    const limits = await this.forSite(siteId);
    if (limits.pagesLimit === null) return;
    const [{ count }] = await this.dataSource.query<{ count: string }[]>(
      `SELECT COUNT(*) AS count FROM tb_page WHERE "siteId" = $1 AND type = 'CUSTOMER_VIEW'`,
      [siteId],
    );
    if (Number(count) >= limits.pagesLimit) {
      throw limitReached(
        `O ${limits.plan} permite até ${limits.pagesLimit} páginas por site.`,
        limits,
      );
    }
  }

  /** `next` = quantidade de componentes que a página terá depois do save. */
  async assertComponents(pageId: string, next: number): Promise<void> {
    const rows = await this.dataSource.query<
      { site_id: string; count: string }[]
    >(
      `SELECT p."siteId" AS site_id,
              (SELECT COUNT(*) FROM component c WHERE c."pageId" = p.id) AS count
         FROM tb_page p WHERE p.id = $1`,
      [pageId],
    );
    if (rows.length === 0) return; // página inexistente: quem chamou dá 404
    const limits = await this.forSite(rows[0].site_id);
    const current = Number(rows[0].count);
    if (limits.componentsLimit === null || next <= limits.componentsLimit)
      return;
    if (next <= current) return; // já estava acima (downgrade): pode reduzir
    throw limitReached(
      `O ${limits.plan} permite até ${limits.componentsLimit} componentes por página.`,
      limits,
    );
  }

  private async withDefault(row: LimitsRow | undefined): Promise<PlanLimits> {
    let plan = row?.name ? row : undefined;
    if (!plan) {
      const [fallback] = await this.dataSource.query<LimitsRow[]>(
        `SELECT name, "pagesLimit", "componentsLimit", "templatesLimit" FROM tb_plans WHERE name = $1`,
        [DEFAULT_PLAN_NAME],
      );
      plan = fallback ?? {
        name: DEFAULT_PLAN_NAME,
        pagesLimit: 3,
        componentsLimit: 10,
        templatesLimit: 1,
      };
    }
    return {
      plan: plan.name ?? DEFAULT_PLAN_NAME,
      pagesLimit: plan.pagesLimit,
      componentsLimit: plan.componentsLimit,
      templatesLimit: plan.templatesLimit,
    };
  }
}

function limitReached(message: string, limits: PlanLimits) {
  return new ForbiddenException({
    message: `${message} Faça upgrade do plano para continuar.`,
    code: 'PLAN_LIMIT',
    limits,
  });
}
