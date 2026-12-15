import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Business } from './entities/business.entity';
import { Brackets, In, Repository } from 'typeorm';
import { Address } from 'src/user/entities/address.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Category } from 'src/category/entities/category.entity';
import { ImageService } from '../storage/image.service';
import { SiteService } from '../site/site.service';
import { ContentInvalidator } from '../cache/content-invalidator';
import { SearchBusinessDto } from './dto/search-business.dto';
import { AdminBusinessQueryDto } from './dto/admin-business-query.dto';
import { PublicBusiness, toPublicBusiness } from './storefront';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';
import { paginated, Paginated, skipOf } from '../common/pagination';
import { escapeLike } from '../common/escape-like';
import { TypeSite } from '../site/entities/TypeSite';
import { Status } from '../user/entities/status';
import { Page } from 'src/pages/entities/page.entity';
import { Site } from 'src/site/entities/site.entity';
import { ConfigService } from '@nestjs/config';

import { cpf, cnpj } from 'cpf-cnpj-validator';
import { Product } from 'src/products/entities/product.entity';

/** Vitrine: invalidada por mudanças de negócio/site; TTL só como rede. */
const STOREFRONT_TTL = 300;

@Injectable()
export class BusinessService {
  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
    @InjectRepository(Seller)
    private readonly sellerRepository: Repository<Seller>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,
    private readonly configService: ConfigService,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly images: ImageService,
    private readonly sites: SiteService,
    private readonly invalidator: ContentInvalidator,
    private readonly cache: CacheService,
  ) {}

  /** ID do registro de vendedor do usuário (403 se não for vendedor). */
  async sellerIdOfUser(userId: string): Promise<string> {
    const seller = await this.sellerRepository.findOne({
      where: { user: { id: userId } },
    });
    if (!seller) throw new ForbiddenException('Usuário não é vendedor');
    return seller.id;
  }

  async create(createBusinessDto: CreateBusinessDto) {
    if (createBusinessDto.document) {
      const rawDoc = createBusinessDto.document.replace(/\D/g, '');

      const isValid =
        (rawDoc.length === 11 && cpf.isValid(rawDoc)) ||
        (rawDoc.length === 14 && cnpj.isValid(rawDoc));

      if (!isValid) {
        throw new BadRequestException('Documento inválido (CPF/CNPJ).');
      }

      createBusinessDto.document =
        rawDoc.length === 11 ? cpf.format(rawDoc) : cnpj.format(rawDoc);
    }

    const business = this.businessRepository.create(createBusinessDto);
    business.createdAt = new Date();

    if (createBusinessDto.addressId) {
      const address = await this.addressRepository.findOne({
        where: { id: createBusinessDto.addressId },
      });

      if (!address) throw new NotFoundException('Endereço não encontrado');
      business.address = address;
    }

    if (createBusinessDto.sellerId) {
      const seller = await this.sellerRepository.findOne({
        where: { id: createBusinessDto.sellerId },
      });

      if (!seller) throw new NotFoundException('Vendedor não encontrado');
      business.seller = seller;
    }

    const categoriesId = createBusinessDto.categoriesId;
    if (categoriesId && categoriesId.length > 0) {
      const categories: Category[] = [];

      for (const categoryId of categoriesId) {
        const category = await this.categoryRepository.findOne({
          where: { id: categoryId },
        });

        if (!category)
          throw new NotFoundException(
            `Categoria com ID ${categoryId} não encontrada`,
          );

        if (!categories.find((c) => c.id === category.id)) {
          categories.push(category);
        }
      }

      business.categories = categories;
    }

    // Negócio, site e página inicial juntos: sem negócio órfão sem site.
    const saved = await this.businessRepository.manager.transaction(
      async (manager) => {
        const created = await manager.save(business);
        await this.sites.createForBusiness(created, manager);
        return created;
      },
    );
    return this.findOne(saved.id);
  }

  async updateLogo(id: string, file: Express.Multer.File) {
    return this.updateImage(id, file, 'logo');
  }

  async updateBanner(id: string, file: Express.Multer.File) {
    return this.updateImage(id, file, 'banner');
  }

  /** Grava a imagem no storage e guarda só a chave [B12]. */
  private async updateImage(
    id: string,
    file: Express.Multer.File,
    kind: 'logo' | 'banner',
  ) {
    if (!file) throw new BadRequestException('Imagem é obrigatória');
    const business = await this.businessRepository.findOne({ where: { id } });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const field = kind === 'logo' ? 'logoKey' : 'bannerKey';
    const key = await this.images.replace(kind, file.buffer, business[field]);
    await this.businessRepository.update(id, { [field]: key });
    await this.invalidator.siteOfBusiness(id);
    return this.findOne(id);
  }

  /**
   * Vitrine pública: só negócios ACTIVE com site publicado, paginada,
   * filtrada e sem dados pessoais. Cacheada (grupo "storefront", invalidado
   * por qualquer mudança de negócio/site) [E2.4, B11].
   */
  storefront(query: SearchBusinessDto): Promise<Paginated<PublicBusiness>> {
    return this.cache.getOrSet(
      CacheGroups.storefront(),
      ['businesses', query],
      STOREFRONT_TTL,
      () => this.queryStorefront(query),
    );
  }

  private async queryStorefront(
    query: SearchBusinessDto,
  ): Promise<Paginated<PublicBusiness>> {
    // Só joins 1:1 (site, endereço): sem linhas duplicadas, LIMIT/OFFSET
    // direto. Categorias entram por EXISTS no filtro e são carregadas depois.
    const qb = this.businessRepository
      .createQueryBuilder('business')
      .innerJoin('business.site', 'site', 'site.type = :posted', {
        posted: TypeSite.POSTED_PAGE,
      })
      .leftJoin('business.address', 'address')
      .where('business.status = :active', { active: Status.ACTIVE });

    if (query.search) {
      qb.andWhere(
        '(business.name ILIKE :search OR business.description ILIKE :search)',
        { search: `%${escapeLike(query.search)}%` },
      );
    }
    if (query.categories?.length) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM tb_business_categories bc
                 WHERE bc.business_id = business.id
                   AND bc.category_id IN (:...categories))`,
        { categories: query.categories },
      );
    }
    if (query.gender?.length) {
      qb.andWhere(
        new Brackets((w) =>
          query.gender!.forEach((g, i) =>
            w.orWhere(`business.targetGender ILIKE :g${i}`, {
              [`g${i}`]: `%"${g}"%`,
            }),
          ),
        ),
      );
    }
    if (query.city) {
      qb.andWhere('address.city ILIKE :city', { city: escapeLike(query.city) });
    }
    if (query.state) {
      qb.andWhere('UPPER(address.state) = :state', {
        state: query.state.toUpperCase(),
      });
    }

    const total = await qb.getCount();

    qb.select('business.id', 'id');
    if (query.sort === 'newest') {
      qb.orderBy('business.createdAt', 'DESC', 'NULLS LAST');
    } else if (query.sort === 'rating') {
      qb.addSelect(
        `(SELECT AVG(e.note) FROM "business-evaluation" e WHERE e."businessId" = business.id)`,
        'rating',
      ).orderBy('rating', 'DESC', 'NULLS LAST');
    } else {
      qb.orderBy('business.name', query.sort === '-name' ? 'DESC' : 'ASC');
    }
    const rows = await qb
      .addOrderBy('business.id', 'ASC')
      .offset(skipOf(query))
      .limit(query.limit)
      .getRawMany<{ id: string }>();
    const ids = rows.map((r) => r.id);

    const entities = ids.length
      ? await this.businessRepository.find({
          where: { id: In(ids) },
          relations: { site: true, address: true, categories: true },
        })
      : [];
    const byId = new Map(entities.map((e) => [e.id, e]));
    const ratings = await this.ratingsOf(ids);
    return paginated(
      ids
        .map((id) => byId.get(id))
        .filter((b): b is Business => Boolean(b))
        .map((b) => toPublicBusiness(b, ratings.get(b.id))),
      total,
      query,
    );
  }

  /** Lojas públicas na ordem dos IDs pedidos; as não públicas são omitidas. */
  async publicByIds(ids: string[]): Promise<PublicBusiness[]> {
    if (ids.length === 0) return [];
    const entities = await this.businessRepository.find({
      where: {
        id: In(ids),
        status: Status.ACTIVE,
        site: { type: TypeSite.POSTED_PAGE },
      },
      relations: { site: true, address: true, categories: true },
    });
    const byId = new Map(entities.map((e) => [e.id, e]));
    const ratings = await this.ratingsOf(ids);
    return ids
      .map((id) => byId.get(id))
      .filter((b): b is Business => Boolean(b))
      .map((b) => toPublicBusiness(b, ratings.get(b.id)));
  }

  /** Média e quantidade de avaliações, numa consulta agrupada (sem N+1). */
  private async ratingsOf(
    ids: string[],
  ): Promise<Map<string, { average: number | null; count: number }>> {
    if (ids.length === 0) return new Map();
    const rows = await this.businessRepository.manager.query<
      { id: string; average: string | null; count: string }[]
    >(
      `SELECT "businessId" AS id, AVG(note) AS average, COUNT(*) AS count
         FROM "business-evaluation" WHERE "businessId" = ANY($1::uuid[])
        GROUP BY "businessId"`,
      [ids],
    );
    return new Map(
      rows.map((r) => [
        r.id,
        {
          average:
            r.average === null ? null : Math.round(Number(r.average) * 10) / 10,
          count: Number(r.count),
        },
      ]),
    );
  }

  /** Página pública do negócio: mesmas regras da vitrine. */
  async findPublic(id: string): Promise<PublicBusiness> {
    return this.cache.getOrSet(
      CacheGroups.storefront(),
      ['business', id],
      STOREFRONT_TTL,
      async () => {
        const [business] = await this.businessRepository.find({
          where: {
            id,
            status: Status.ACTIVE,
            site: { type: TypeSite.POSTED_PAGE },
          },
          relations: { site: true, address: true, categories: true },
        });
        if (!business) throw new NotFoundException('Negócio não encontrado');
        const ratings = await this.ratingsOf([id]);
        return toPublicBusiness(business, ratings.get(id));
      },
    );
  }

  /** Painel do admin: todos os status (ex.: fila de aprovação), paginado. */
  /** Painel/fila do admin: todos os status, com contadores, paginado no banco [E1.6]. */
  async listForAdmin(
    query: AdminBusinessQueryDto,
  ): Promise<
    Paginated<Business & { reviewsCount: number; reportsCount: number }>
  > {
    const qb = this.businessRepository
      .createQueryBuilder('business')
      .leftJoin('business.seller', 'seller')
      .leftJoin('seller.user', 'user')
      .leftJoin('business.site', 'site')
      .leftJoin('business.address', 'address')
      .leftJoin('business.categories', 'category')
      .select([
        'business.id',
        'business.name',
        'business.status',
        'business.createdAt',
        'business.document',
        'business.description',
        'business.deliveryMethods',
        'business.minimumTargetAge',
        'business.maximumTargetAge',
        'business.targetGender',
        'business.logoKey',
        'seller.id',
        'user.id',
        'user.name',
        'user.email',
        'site.id',
        'site.slug',
        'site.type',
        'address',
        'category.id',
        'category.name',
      ])
      .skip(skipOf(query))
      .take(query.limit);

    if (query.status)
      qb.andWhere('business.status = :status', { status: query.status });
    const term = query.q?.trim();
    if (term)
      qb.andWhere('business.name ILIKE :term', {
        term: `%${escapeLike(term)}%`,
      });
    if (query.sort === 'oldest') qb.orderBy('business.createdAt', 'ASC');
    else qb.orderBy('business.name', query.sort === 'name' ? 'ASC' : 'DESC');
    qb.addOrderBy('business.id', 'ASC');

    const [items, total] = await qb.getManyAndCount();
    const counts = await this.countsFor(items.map((b) => b.id));
    return paginated(
      items.map((b) =>
        Object.assign(
          b,
          counts.get(b.id) ?? { reviewsCount: 0, reportsCount: 0 },
        ),
      ),
      total,
      query,
    );
  }

  /** Avaliações e denúncias por negócio, só dos IDs da página. */
  private async countsFor(
    ids: string[],
  ): Promise<Map<string, { reviewsCount: number; reportsCount: number }>> {
    const result = new Map<
      string,
      { reviewsCount: number; reportsCount: number }
    >();
    if (!ids.length) return result;
    const rows = await this.businessRepository
      .createQueryBuilder('business')
      .select('business.id', 'id')
      .addSelect(
        (sub) =>
          sub
            .select('COUNT(*)')
            .from('business-evaluation', 'e')
            .where('e."businessId" = business.id'),
        'reviews',
      )
      .addSelect(
        (sub) =>
          sub
            .select('COUNT(*)')
            .from('business-report', 'r')
            .where('r."businessId" = business.id'),
        'reports',
      )
      .where('business.id IN (:...ids)', { ids })
      .getRawMany<{ id: string; reviews: string; reports: string }>();
    for (const r of rows)
      result.set(r.id, {
        reviewsCount: Number(r.reviews),
        reportsCount: Number(r.reports),
      });
    return result;
  }

  /** Negócios por status, contados no banco (cartões do painel). */
  async summaryForAdmin(): Promise<{
    total: number;
    byStatus: Record<Status, number>;
  }> {
    const rows = await this.businessRepository
      .createQueryBuilder('business')
      .select('business.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('business.status')
      .getRawMany<{ status: Status; count: string }>();
    const byStatus = Object.fromEntries(
      Object.values(Status).map((s) => [s, 0]),
    ) as Record<Status, number>;
    for (const r of rows) byStatus[r.status] = Number(r.count);
    return {
      total: rows.reduce((n, r) => n + Number(r.count), 0),
      byStatus,
    };
  }

  /** Negócios criados por dia nos últimos `days` dias. */
  async createdPerDay(
    days: number,
  ): Promise<{ date: string; count: number }[]> {
    const since = new Date(Date.now() - days * 24 * 3600 * 1000);
    const rows = await this.businessRepository
      .createQueryBuilder('business')
      .select("TO_CHAR(business.createdAt, 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'count')
      .where('business.createdAt >= :since', { since })
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany<{ date: string; count: string }>();
    return rows.map((r) => ({ date: r.date, count: Number(r.count) }));
  }

  async findBusinessBySellerId(id: string) {
    const businesses = await this.businessRepository.find({
      relations: [
        'seller',
        'address',
        'categories',
        'businessReports',
        'businessEvaluations',
        'site',
        'site.index',
      ],
      where: { seller: { id: id } },
    });

    return businesses.map((b) => {
      return b;
    });
  }

  async findOne(id: string) {
    const business = await this.businessRepository.findOne({
      where: { id },
      relations: ['seller', 'address', 'categories', 'site', 'site.index'],
    });

    if (!business) throw new NotFoundException('Negócio não encontrado');

    return business;
  }

  async update(id: string, updateBusinessDto: UpdateBusinessDto) {
    const business = await this.findOne(id);
    if (!business) throw new NotFoundException('Negócio não encontrado');

    if (updateBusinessDto.document) {
      const rawDoc = updateBusinessDto.document.replace(/\D/g, '');

      const isValid =
        (rawDoc.length === 11 && cpf.isValid(rawDoc)) ||
        (rawDoc.length === 14 && cnpj.isValid(rawDoc));

      if (!isValid) {
        throw new BadRequestException('Documento inválido (CPF/CNPJ).');
      }

      updateBusinessDto.document =
        rawDoc.length === 11 ? cpf.format(rawDoc) : cnpj.format(rawDoc);
    }

    if (updateBusinessDto.addressId) {
      const address = await this.addressRepository.findOne({
        where: { id: updateBusinessDto.addressId },
      });
      if (!address) throw new NotFoundException('Endereço não encontrado');
      business.address = address;
    }

    if (updateBusinessDto.categoriesId?.length) {
      const categories: Category[] = [];

      for (const categoryId of updateBusinessDto.categoriesId) {
        const category = await this.categoryRepository.findOne({
          where: { id: categoryId },
        });
        if (!category)
          throw new NotFoundException(
            `Categoria com ID ${categoryId} não encontrada`,
          );

        if (!categories.find((c) => c.id === category.id)) {
          categories.push(category);
        }
      }

      business.categories = categories;
    }

    this.businessRepository.merge(business, updateBusinessDto);
    const saved = await this.businessRepository.save(business);
    await this.invalidator.siteOfBusiness(id);
    return saved;
  }

  /**
   * Remove o negócio; produtos, site, páginas e pedidos saem por cascata no
   * banco. As imagens são apagadas do storage depois do commit. Antes os
   * erros eram engolidos e a rota respondia sucesso mesmo falhando.
   */
  async remove(id: string): Promise<void> {
    const business = await this.businessRepository.findOne({
      where: { id },
      select: { id: true, logoKey: true, bannerKey: true },
    });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const keys = await this.businessRepository.manager.query<
      { key: string | null }[]
    >(
      `SELECT i.image_key AS key FROM tb_product_images i
         JOIN tb_products p ON p.id = i."productId" WHERE p."businessId" = $1
       UNION ALL
       SELECT d.image_key FROM component_data d
         JOIN component c ON c.id = d."componentId"
         JOIN tb_page pg ON pg.id = c."pageId"
         JOIN tb_site s ON s.id = pg."siteId" WHERE s."businessId" = $1`,
      [id],
    );

    await this.invalidator.siteOfBusiness(id, true);
    await this.businessRepository.delete(id);
    await this.invalidator.products([id]);

    for (const key of [
      business.logoKey,
      business.bannerKey,
      ...keys.map((k) => k.key),
    ]) {
      await this.images.remove(key);
    }
  }
}
