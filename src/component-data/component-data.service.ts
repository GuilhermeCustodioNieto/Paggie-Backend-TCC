import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ComponentData } from './entities/component-data.entity';
import { Repository, In } from 'typeorm';
import { Component } from 'src/components/entities/component.entity';
import { CreateComponentDataDto } from './dto/create-component-data.dto';
import { UpdateComponentDataDto } from './dto/update-component-data.dto';
import { Express } from 'express';
import sharp from 'sharp';
import { Product } from 'src/products/entities/product.entity';

@Injectable()
export class ComponentDataService {
  constructor(
    @InjectRepository(ComponentData)
    private readonly componentDataRepository: Repository<ComponentData>,

    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  // -------------------------------------------------------------------------
  // CREATE
  // -------------------------------------------------------------------------
  async create(createDto: CreateComponentDataDto, file?: Express.Multer.File) {
    const { componentId, productIds = [] } = createDto;

    const component = await this.componentRepository.findOne({
      where: { id: String(componentId) },
    });

    if (!component) throw new NotFoundException('Componente não encontrado');

    const products = productIds.length
      ? await this.productRepository.find({ where: { id: In(productIds) } })
      : [];

    if (productIds.length && products.length !== productIds.length)
      throw new NotFoundException('Um ou mais produtos não foram encontrados');

    let imageBuffer: Buffer | null = null;

    // 🔥 Se o usuário enviou imagem no momento da criação
    if (file) {
      imageBuffer = await sharp(file.buffer)
        .resize({ width: 600 })
        .jpeg({ quality: 80 })
        .toBuffer();
    }

    const componentData = this.componentDataRepository.create({
      ...createDto,
      image: imageBuffer ?? undefined,
      component,
      products,
    });

    const saved = await this.componentDataRepository.save(componentData);

    return {
      ...saved,
      imageBase64: saved.image?.toString('base64') || null,
    };
  }

  // -------------------------------------------------------------------------
  // FIND ALL
  // -------------------------------------------------------------------------
  async findAll() {
    const data = await this.componentDataRepository.find({
      relations: ['component', 'products'],
    });

    return data.map((item) => ({
      ...item,
      imageBase64: item.image?.toString('base64') || null,
      image: undefined,
    }));
  }

  // -------------------------------------------------------------------------
  // FIND ONE
  // -------------------------------------------------------------------------
  async findOne(id: string) {
    const componentData = await this.componentDataRepository.findOne({
      where: { id },
      relations: ['component', 'products'],
    });

    if (!componentData)
      throw new NotFoundException('Dados do componente não encontrados');

    return {
      ...componentData,
      imageBase64: componentData.image?.toString('base64') || null,
      image: undefined,
    };
  }

  // -------------------------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------------------------
  async update(
    id: string,
    updateDto: UpdateComponentDataDto,
    file?: Express.Multer.File,
  ) {
    const componentData = await this.componentDataRepository.findOne({
      where: { id },
      relations: ['component', 'products'],
    });

    if (!componentData)
      throw new NotFoundException('Dados do componente não encontrados');

    if (updateDto.productIds) {
      const products = await this.productRepository.find({
        where: { id: In(updateDto.productIds) },
      });

      if (products.length !== updateDto.productIds.length)
        throw new NotFoundException(
          'Um ou mais produtos não foram encontrados',
        );

      componentData.products = products;
    }

    // 🔥 Caso o usuário envie uma imagem no update normal
    if (file) {
      const jpegBuffer = await sharp(file.buffer)
        .resize({ width: 600 })
        .jpeg({ quality: 80 })
        .toBuffer();

      componentData.image = jpegBuffer;
    }

    this.componentDataRepository.merge(componentData, updateDto);
    const updated = await this.componentDataRepository.save(componentData);

    return {
      ...updated,
      imageBase64: updated.image?.toString('base64') || null,
      image: undefined,
    };
  }

  // -------------------------------------------------------------------------
  // DELETE
  // -------------------------------------------------------------------------
  async remove(id: string) {
    const componentData = await this.componentDataRepository.findOne({
      where: { id },
    });

    if (!componentData)
      throw new NotFoundException('Dados do componente não encontrados');

    return this.componentDataRepository.delete(id);
  }

  // -------------------------------------------------------------------------
  // UPDATE IMAGE (rota específica)
  // -------------------------------------------------------------------------
  async updateImage(id: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Arquivo de imagem é obrigatório');

    const componentData = await this.componentDataRepository.findOne({
      where: { id },
    });

    if (!componentData)
      throw new NotFoundException('Dados do componente não encontrados');

    const jpegBuffer = await sharp(file.buffer)
      .resize({ width: 600 })
      .jpeg({ quality: 80 })
      .toBuffer();

    componentData.image = jpegBuffer;
    const saved = await this.componentDataRepository.save(componentData);

    return {
      ...saved,
      imageBase64: saved.image?.toString('base64'),
      image: undefined,
    };
  }

  // -------------------------------------------------------------------------
  // GET RAW IMAGE
  // -------------------------------------------------------------------------
  async getImage(id: string): Promise<Buffer> {
    const componentData = await this.componentDataRepository.findOne({
      where: { id },
    });

    if (!componentData?.image)
      throw new NotFoundException('Imagem não encontrada');

    return componentData.image;
  }
}
