import { findPage, PaginationQueryDto } from 'src/common/pagination';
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
import { Product } from 'src/products/entities/product.entity';
import { ImageService } from '../storage/image.service';
import { ContentInvalidator } from '../cache/content-invalidator';

@Injectable()
export class ComponentDataService {
  constructor(
    @InjectRepository(ComponentData)
    private readonly componentDataRepository: Repository<ComponentData>,

    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    private readonly images: ImageService,
    private readonly invalidator: ContentInvalidator,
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

    const imageKey = file
      ? await this.images.upload('component', file.buffer)
      : null;

    const componentData = this.componentDataRepository.create({
      ...createDto,
      imageKey,
      component,
      products,
    });

    const saved = await this.componentDataRepository.save(componentData);
    await this.invalidator.siteOfPage(component.pageId);
    return this.findOne(saved.id);
  }

  // -------------------------------------------------------------------------
  // FIND ALL
  // -------------------------------------------------------------------------
  findAll(q: PaginationQueryDto) {
    return findPage(this.componentDataRepository, q, {
      relations: ['component', 'products'],
      order: { id: 'ASC' },
    });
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

    return componentData;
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

    let obsoleteKey: string | null = null;
    if (file) {
      obsoleteKey = componentData.imageKey;
      componentData.imageKey = await this.images.upload(
        'component',
        file.buffer,
      );
    }

    this.componentDataRepository.merge(componentData, updateDto);
    await this.componentDataRepository.save(componentData);
    await this.images.remove(obsoleteKey);
    await this.invalidator.siteOfComponentData(id);
    return this.findOne(id);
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

    await this.invalidator.siteOfComponentData(id);
    const result = await this.componentDataRepository.delete(id);
    await this.images.remove(componentData.imageKey);
    return result;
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

    componentData.imageKey = await this.images.replace(
      'component',
      file.buffer,
      componentData.imageKey,
    );
    await this.componentDataRepository.save(componentData);
    await this.invalidator.siteOfComponentData(id);
    return this.findOne(id);
  }
}
