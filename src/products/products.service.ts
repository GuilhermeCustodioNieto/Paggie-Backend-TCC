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

/** Produto como a API devolve: imagens como URLs (capa primeiro), sem blobs [B12]. */
export type ProductView = Omit<Product, 'images' | 'business'> & {
  images: string[];
  imageList: { id: string; url: string | null }[];
  business: string | undefined;
};

export function toProductView(product: Product): ProductView {
  const images = [...(product.images ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  return {
    ...product,
    business:
      typeof product.business === 'string'
        ? product.business
        : product.business?.id,
    images: images.map((i) => i.url).filter((u): u is string => Boolean(u)),
    imageList: images.map((i) => ({ id: i.id, url: i.url })),
  };
}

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
  ) {}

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
    return this.findOne(product.id);
  }

  async uploadImages(productId: string, files: Express.Multer.File[] = []) {
    const product = await this.getEntityById(productId);
    const next = product.images.length;
    await this.storeImages(product, files, next);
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

  async findAll(query: ListProductsDto): Promise<Paginated<ProductView>> {
    const [products, total] = await this.productRepository.findAndCount({
      where: {
        ...(query.businessId ? { business: { id: query.businessId } } : {}),
        ...(query.search ? { name: ILike(`%${query.search}%`) } : {}),
      },
      relations: { images: true },
      loadRelationIds: { relations: ['business'] },
      order: { name: 'ASC' },
      skip: skipOf(query),
      take: query.limit,
    });
    return paginated(products.map(toProductView), total, query);
  }

  async findOne(id: string): Promise<ProductView> {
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
    return this.findOne(id);
  }

  async remove(id: string) {
    const product = await this.getEntityById(id);
    const keys = product.images.map((i) => i.imageKey);
    await this.productRepository.remove(product);
    for (const key of keys) await this.images.remove(key);
    return { deleted: true };
  }

  private async getEntityById(id: string): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['images'],
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }
}
