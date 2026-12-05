import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FavoriteBusiness } from './favorite-business.entity';
import { Business } from '../entities/business.entity';
import { BusinessService } from '../business.service';
import { PublicBusiness } from '../storefront';
import {
  paginated,
  Paginated,
  PaginationQueryDto,
  skipOf,
} from '../../common/pagination';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(FavoriteBusiness)
    private readonly favorites: Repository<FavoriteBusiness>,
    @InjectRepository(Business)
    private readonly businesses: Repository<Business>,
    private readonly businessService: BusinessService,
  ) {}

  /** Idempotente: favoritar de novo não duplica nem dá erro. */
  async add(userId: string, businessId: string): Promise<void> {
    if (!(await this.businesses.existsBy({ id: businessId }))) {
      throw new NotFoundException('Negócio não encontrado');
    }
    await this.favorites
      .createQueryBuilder()
      .insert()
      .values({ userId, businessId })
      .orIgnore()
      .execute();
  }

  async remove(userId: string, businessId: string): Promise<void> {
    await this.favorites.delete({ userId, businessId });
  }

  /** IDs favoritados (para pintar os corações da vitrine). */
  async ids(userId: string): Promise<string[]> {
    const rows = await this.favorites.find({
      where: { userId },
      select: { businessId: true },
      order: { createdAt: 'DESC' },
    });
    return rows.map((r) => r.businessId);
  }

  /** Favoritos visíveis ao público (lojas bloqueadas somem da lista). */
  async list(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<Paginated<PublicBusiness>> {
    const [rows, total] = await this.favorites.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: skipOf(query),
      take: query.limit,
    });
    const items = await this.businessService.publicByIds(
      rows.map((r) => r.businessId),
    );
    return paginated(items, total, query);
  }
}
