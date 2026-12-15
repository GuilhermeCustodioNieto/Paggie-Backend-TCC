import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListProductsDto } from './dto/list-products.dto';
import { Product } from './entities/product.entity';
import { Business } from '../business/entities/business.entity';
import { ProductImage } from './entities/product-images.entity';
import { ImageService } from '../storage/image.service';
import { paginated, Paginated, skipOf } from '../common/pagination';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';
import { ContentInvalidator } from '../cache/content-invalidator';
import { escapeLike } from '../common/escape-like';

/** Produto como a API devolve: imagens como URLs (capa primeiro), sem blobs [B12]. */
export type ProductView = Omit<Product, 'images' | 'business'> & {
  images: string[];
  imageList: { id: string; url: string | null }[];
  business: string | undefined;
};

/** Com `loadRelationIds`, `business` vem como o id (string). */
function businessIdOf(product: Product): string | undefined {
  const business = product.business as Business | string | undefined;
  return typeof business === 'string' ? business : business?.id;
}

export function toProductView(product: Product): ProductView {
  const images = [...(product.images ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  return {
    ...product,
    business: businessIdOf(product),
    images: images.map((i) => i.url).filter((u): u is string => Boolean(u)),
    imageList: images.map((i) => ({ id: i.id, url: i.url })),
  };
}

/** Estoque muda a cada compra: TTL curto, e a compra invalida. */
const PRODUCT_TTL = 120;

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,

    @InjectRepository(ProductImage)
    private readonly imageRepository: Repository<ProductImage>,

    private readonly images: ImageService,
    private readonly cache: CacheService,
    private readonly invalidator: ContentInvalidator,
  ) {}

  /** Produto mudou: detalhe, listagem do negócio e sites que o exibem. */
  private changed(productId: string, businessId: string | undefined) {
    return Promise.all([
      this.cache.invalidate(CacheGroups.product(productId)),
      this.invalidator.products([businessId]),
    ]);
  }

  async create(
    createProductDto: CreateProductDto,
    files: Express.Multer.File[] = [],
  ): Promise<ProductView> {
    const business = await this.businessRepository.findOne({
      where: { id: createProductDto.businessId },
      select: { id: true },
    });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const product = await this.productRepository.save(
      this.productRepository.create({ ...createProductDto, business }),
    );
    await this.storeImages(product, files, 0);
    await this.changed(product.id, business.id);
    return this.findOne(product.id);
  }

  async uploadImages(productId: string, files: Express.Multer.File[] = []) {
    const product = await this.getEntityById(productId);
    const next = product.images.length;
    await this.storeImages(product, files, next);
    await this.changed(productId, businessIdOf(product));
    const view = await this.findOne(productId);
    return {
      ok: true,
      message: 'Imagens enviadas com sucesso',
      images: view.imageList,
    };
  }

  async removeImage(productId: string, imageId: string): Promise<void> {
    const image = await this.imageRepository.findOne({
      where: { id: imageId, product: { id: productId } },
    });
    if (!image) throw new NotFoundException('Imagem não encontrada');
    await this.imageRepository.delete(image.id);
    await this.images.remove(image.imageKey);
    await this.invalidator.productsById([productId]);
  }

  private async storeImages(
    product: Product,
    files: Express.Multer.File[],
    firstPosition: number,
  ): Promise<void> {
    for (const [index, file] of files.entries()) {
      const imageKey = await this.images.upload('product', file.buffer);
      await this.imageRepository.save(
        this.imageRepository.create({
          imageKey,
          position: firstPosition + index,
          product,
        }),
      );
    }
  }

  /** Listagem de um negócio (vitrine) vem do cache; busca global não. */
  findAll(query: ListProductsDto): Promise<Paginated<ProductView>> {
    if (!query.businessId) return this.queryProducts(query);
    return this.cache.getOrSet(
      CacheGroups.businessProducts(query.businessId),
      ['list', query],
      PRODUCT_TTL,
      () => this.queryProducts(query),
    );
  }

  private async queryProducts(
    query: ListProductsDto,
  ): Promise<Paginated<ProductView>> {
    const [products, total] = await this.productRepository.findAndCount({
      where: {
        ...(query.businessId ? { business: { id: query.businessId } } : {}),
        ...(query.search
          ? { name: ILike(`%${escapeLike(query.search)}%`) }
          : {}),
      },
      relations: { images: true },
      loadRelationIds: { relations: ['business'] },
      order: { name: 'ASC' },
      skip: skipOf(query),
      take: query.limit,
    });
    return paginated(products.map(toProductView), total, query);
  }

  findOne(id: string): Promise<ProductView> {
    return this.cache.getOrSet(
      CacheGroups.product(id),
      ['detail'],
      PRODUCT_TTL,
      () => this.queryProduct(id),
    );
  }

  private async queryProduct(id: string): Promise<ProductView> {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['images', 'reviews'],
      loadRelationIds: { relations: ['business'] },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return toProductView(product);
  }

  async findOneByName(name: string): Promise<ProductView> {
    const product = await this.productRepository.findOne({
      where: { name },
      relations: ['images', 'reviews'],
      loadRelationIds: { relations: ['business'] },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return toProductView(product);
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const product = await this.getEntityById(id);
    Object.assign(product, updateProductDto);
    await this.productRepository.save(product);
    await this.changed(id, businessIdOf(product));
    return this.findOne(id);
  }

  async remove(id: string) {
    const product = await this.getEntityById(id);
    const keys = product.images.map((i) => i.imageKey);
    const businessId = businessIdOf(product);
    await this.productRepository.remove(product);
    for (const key of keys) await this.images.remove(key);
    await this.changed(id, businessId);
    return { deleted: true };
  }

  private async getEntityById(id: string): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: { images: true },
      loadRelationIds: { relations: ['business'] },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }
}
