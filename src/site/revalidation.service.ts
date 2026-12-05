import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ContentInvalidator } from '../cache/content-invalidator';
import { Site } from './entities/site.entity';

/** Tags de cache do Next (fetch com `next: { tags }`), iguais no front. */
export const revalidationTags = {
  site: (slug: string) => `site:${slug}`,
  storefront: 'storefront',
} as const;

/**
 * Quando um site muda, avisa o front (Vercel) para regenerar as páginas
 * ISR: POST FRONT_REVALIDATE_URL com o segredo REVALIDATE_SECRET [E2.2].
 * Sem as variáveis, não faz nada (o ISR expira pelo `revalidate`).
 * Falha do front nunca afeta a escrita.
 */
@Injectable()
export class RevalidationService implements OnModuleInit {
  private readonly logger = new Logger(RevalidationService.name);
  private readonly url?: string;
  private readonly secret?: string;

  constructor(
    config: ConfigService,
    private readonly invalidator: ContentInvalidator,
    @InjectRepository(Site) private readonly sites: Repository<Site>,
  ) {
    this.url = config.get<string>('FRONT_REVALIDATE_URL');
    this.secret = config.get<string>('REVALIDATE_SECRET');
  }

  onModuleInit(): void {
    if (this.url && this.secret) {
      this.invalidator.onSiteChange((ids) => this.revalidateSites(ids));
    }
  }

  async revalidateSites(siteIds: string[]): Promise<void> {
    const sites = siteIds.length
      ? await this.sites.find({
          where: { id: In(siteIds) },
          select: { id: true, slug: true },
        })
      : [];
    await this.send([
      ...sites.map((s) => revalidationTags.site(s.slug)),
      revalidationTags.storefront,
    ]);
  }

  /** Slug antigo também precisa sair do cache do front. */
  async revalidateSlug(slug: string): Promise<void> {
    await this.send([revalidationTags.site(slug), revalidationTags.storefront]);
  }

  private async send(tags: string[]): Promise<void> {
    if (!this.url || !this.secret) return;
    try {
      const res = await fetch(this.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-revalidate-secret': this.secret,
        },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok)
        this.logger.warn(`Revalidação recusada pelo front: ${res.status}`);
    } catch (error) {
      this.logger.warn(
        `Front indisponível para revalidar: ${(error as Error).message}`,
      );
    }
  }
}
