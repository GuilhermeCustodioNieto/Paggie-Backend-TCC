import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BusinessReport } from '../business-report/entities/business-report.entity';
import { Report } from '../report/entities/report.entity';
import { Business } from '../business/entities/business.entity';
import { User } from '../user/entities/user.entity';
import { Status } from '../user/entities/status';
import { ContentInvalidator } from '../cache/content-invalidator';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';
import { paginated, Paginated, skipOf } from '../common/pagination';
import { ReportStatus } from './report-status';
import {
  ReportKind,
  ReportQueueQueryDto,
  ResolveReportDto,
} from './dto/moderation.dto';

export interface QueueItem {
  id: string;
  kind: ReportKind;
  reason: string;
  status: ReportStatus;
  response: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
  reporter: { id: string; name: string } | null;
  business: { id: string; name: string; status: Status } | null;
  product: { id: string; name: string } | null;
}

/** Fila de denúncias e status de lojas/usuários, só para ADMIN. */
@Injectable()
export class ModerationService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly invalidator: ContentInvalidator,
    private readonly cache: CacheService,
  ) {}

  async queue(query: ReportQueueQueryDto): Promise<Paginated<QueueItem>> {
    if (query.kind === 'business') {
      const [rows, total] = await this.dataSource
        .getRepository(BusinessReport)
        .findAndCount({
          where: { status: query.status },
          relations: { author: true, business: true },
          order: { date: 'ASC' },
          skip: skipOf(query),
          take: query.limit,
        });
      return paginated(
        rows.map((r) => ({
          id: r.id,
          kind: 'business' as const,
          reason: r.description,
          status: r.status,
          response: r.response,
          createdAt: r.date,
          resolvedAt: r.resolvedAt,
          reporter: r.author ? { id: r.author.id, name: r.author.name } : null,
          business: r.business
            ? {
                id: r.business.id,
                name: r.business.name,
                status: r.business.status,
              }
            : null,
          product: null,
        })),
        total,
        query,
      );
    }
    const [rows, total] = await this.dataSource
      .getRepository(Report)
      .findAndCount({
        where: { status: query.status },
        relations: { user: true, product: { business: true } },
        order: { createdAt: 'ASC' },
        skip: skipOf(query),
        take: query.limit,
      });
    return paginated(
      rows.map((r) => ({
        id: r.id,
        kind: 'product' as const,
        reason: r.reason,
        status: r.status,
        response: r.response,
        createdAt: r.createdAt,
        resolvedAt: r.resolvedAt,
        reporter: { id: r.user.id, name: r.user.name },
        business: r.product.business
          ? {
              id: r.product.business.id,
              name: r.product.business.name,
              status: r.product.business.status,
            }
          : null,
        product: { id: r.product.id, name: r.product.name },
      })),
      total,
      query,
    );
  }

  /** Quantas denúncias abertas há em cada fila (badge do painel). */
  async openCounts(): Promise<Record<ReportKind, number>> {
    const [business, product] = await Promise.all([
      this.dataSource
        .getRepository(BusinessReport)
        .countBy({ status: ReportStatus.OPEN }),
      this.dataSource
        .getRepository(Report)
        .countBy({ status: ReportStatus.OPEN }),
    ]);
    return { business, product };
  }

  async resolve(kind: ReportKind, id: string, dto: ResolveReportDto) {
    const businessId = await this.dataSource.transaction(async (manager) => {
      const entity = kind === 'business' ? BusinessReport : Report;
      const report = await manager.findOne<BusinessReport | Report>(entity, {
        where: { id },
        relations:
          kind === 'business'
            ? { business: true }
            : { product: { business: true } },
      });
      if (!report) throw new NotFoundException('Denúncia não encontrada');
      await manager.update(entity, id, {
        status: dto.decision,
        response: dto.response ?? null,
        resolvedAt: new Date(),
      });
      const target =
        report instanceof BusinessReport
          ? report.business
          : report.product.business;
      if (
        dto.blockBusiness &&
        dto.decision === ReportStatus.RESOLVED &&
        target
      ) {
        await manager.update(Business, target.id, { status: Status.BLOCKED });
        return target.id;
      }
      return undefined;
    });
    if (businessId) await this.businessChanged(businessId);
    return { id, kind, status: dto.decision };
  }

  /** Aprovar (UNDER_ANALYSIS → ACTIVE), bloquear ou reativar uma loja. */
  async setBusinessStatus(id: string, status: Status) {
    const result = await this.dataSource
      .getRepository(Business)
      .update(id, { status });
    if (!result.affected) throw new NotFoundException('Negócio não encontrado');
    await this.businessChanged(id);
    return { id, status };
  }

  /**
   * Bloquear/reativar um usuário. O access token atual vale até expirar
   * (≤ 1h); a renovação relê o status e é recusada.
   */
  async setUserStatus(id: string, status: Status, actorId: string) {
    if (id === actorId) {
      throw new ForbiddenException('Você não pode alterar o próprio status');
    }
    const user = await this.dataSource.getRepository(User).findOneBy({ id });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    if (user.accessLevel?.name === 'ADMIN') {
      throw new ForbiddenException(
        'Administradores não são moderados por aqui',
      );
    }
    await this.dataSource.getRepository(User).update(id, { status });
    return { id, status };
  }

  private async businessChanged(businessId: string) {
    await this.invalidator.siteOfBusiness(businessId);
    await this.invalidator.products([businessId]);
    await this.cache.invalidate(
      CacheGroups.storefront(),
      CacheGroups.adminStats(),
    );
  }
}
