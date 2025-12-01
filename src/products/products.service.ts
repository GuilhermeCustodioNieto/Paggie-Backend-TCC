import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './entities/product.entity';
import { Business } from 'src/business/entities/business.entity';
import { ProductImage } from './entities/product-images.entity';
import sharp from 'sharp';
import type { Express } from 'express';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,

    @InjectRepository(ProductImage)
    private readonly imageRepository: Repository<ProductImage>,
  ) {}

  async create(
    createProductDto: CreateProductDto,
    files: Express.Multer.File[],
  ) {
    const business = await this.businessRepository.findOne({
      where: { id: createProductDto.businessId },
    });
    if (!business) throw new NotFoundException('Negócio não encontrado');

    const product = this.productRepository.create({
      ...createProductDto,
      business,
    });

    const productSaved = await this.productRepository.save(product);

    if (files && files.length > 0) {
      const images = await Promise.all(
        files.map(async (file) => {
          const buffer = await sharp(file.buffer)
            .resize({ width: 800 })
            .jpeg({ quality: 80 })
            .toBuffer();

          const image = this.imageRepository.create({
            imageData: buffer,
            product: productSaved,
          });

          return this.imageRepository.save(image);
        }),
      );

      productSaved.images = images;
    } else {
      productSaved.images = [];
    }

    productSaved.business.logo = undefined;
    productSaved.business.banner = undefined;

    return {
      ...productSaved,
      images: productSaved.images.map((img) =>
        img.imageData.toString('base64'),
      ),
    };
  }

  async uploadImages(productId: string, files: Express.Multer.File[]) {
    const product = await this.getEntityById(productId);

    const processedImages = await Promise.all(
      files.map(async (file) => {
        const buffer = await sharp(file.buffer)
          .resize({ width: 800 })
          .jpeg({ quality: 80 })
          .toBuffer();

        const image = this.imageRepository.create({
          imageData: buffer,
          product,
        });
        return this.imageRepository.save(image);
      }),
    );

    return {
      ok: true,
      message: 'Imagens enviadas com sucesso',
      images: processedImages.map((img) => ({
        id: img.id,
        base64: img.imageData.toString('base64'),
      })),
    };
  }

  async findAll() {
    const products = await this.productRepository.find({
      relations: ['images', 'reviews'],
      loadRelationIds: { relations: ['business'] },
    });

    return products.map((p) => ({
      ...p,
      images: p.images?.map((i) => i.imageData?.toString('base64')) ?? [],
    }));
  }

  async findOne(id: string) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: ['images', 'reviews'],
      loadRelationIds: { relations: ['business'] },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return {
      ...product,
      images: product.images?.map((i) => i.imageData?.toString('base64')) ?? [],
    };
  }

  async findOneByName(name: string) {
    const product = await this.productRepository.findOne({
      where: { name },
      relations: ['images', 'reviews'],
      loadRelationIds: { relations: ['business'] },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return {
      ...product,
      images: product.images?.map((i) => i.imageData?.toString('base64')) ?? [],
    };
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const product = await this.getEntityById(id);
    Object.assign(product, updateProductDto);
    return this.productRepository.save(product);
  }

  async remove(id: string) {
    const product = await this.getEntityById(id);
    await this.productRepository.remove(product);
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
