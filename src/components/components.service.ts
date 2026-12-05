import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not } from 'typeorm';
import { Component } from './entities/component.entity';
import { CreateComponentDto } from './dto/create-component.dto';
import { UpdateComponentDto } from './dto/update-component.dto';
import { ComponentData } from 'src/component-data/entities/component-data.entity';
import { Product } from 'src/products/entities/product.entity';

@Injectable()
export class ComponentsService {
  constructor(
    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,

    @InjectRepository(ComponentData)
    private readonly componentDataRepository: Repository<ComponentData>,
  ) {}

  private convertImages(component: Component) {
    if (!component?.data) return component;

    if (component.data.image) {
      component.data.imageBase64 = `data:image/jpeg;base64,${component.data.image.toString(
        'base64',
      )}`;

      delete component.data.image;
    }

    if (component.data.products?.length) {
      component.data.products = component.data.products.map((product) => {
        if (!product.images) return product;

        const convertedImages = product.images.map((img: any) => {
          const clone = { ...img };

          if (clone.image) {
            clone.imageBase64 = `data:image/jpeg;base64,${clone.image.toString(
              'base64',
            )}`;
            delete clone.image;
          }

          return clone;
        });

        return { ...product, images: convertedImages };
      });
    }

    return component;
  }

  private convertMany(arr: Component[]) {
    return arr.map((c) => this.convertImages(c));
  }

  /** Linha da tabela a partir do DTO. O pageId vem sempre da rota/parâmetro. */
  private toRow(dto: CreateComponentDto, pageId: string): Partial<Component> {
    return {
      id: dto.id,
      parentId: dto.parentId ?? null,
      componentName: dto.componentName,
      x: dto.x,
      y: dto.y,
      width: String(dto.width),
      height: String(dto.height),
      pageId,
      props: dto.props,
    };
  }

  /**
   * IDs de componente são gerados pelo cliente: impede que um upsert
   * sobrescreva componente de outra página (de outro dono) [S12].
   */
  async assertIdsAvailableFor(ids: string[], pageId: string): Promise<void> {
    if (ids.length === 0) return;
    const taken = await this.componentRepository.count({
      where: { id: In(ids), pageId: Not(pageId) },
    });
    if (taken > 0) {
      throw new ForbiddenException('Componente pertence a outra página');
    }
  }

  /** Insere ou atualiza um componente (parametrizado; sem SQL montado à mão). */
  async createOrUpdateExplicitQuery(dto: CreateComponentDto) {
    await this.componentRepository.upsert(this.toRow(dto, dto.pageId), ['id']);
    return this.componentRepository.find({ where: { id: dto.id } });
  }

  // Helper para mapear arquivo ao component (aceita fieldnames com index ou com data.id)
  private findFileForComponent(
    dto: CreateComponentDto,
    index: number,
    files?: Express.Multer.File[],
  ): Express.Multer.File | undefined {
    if (!files || files.length === 0) return undefined;

    // possíveis padrões de fieldname que o front pode enviar:
    // components[0][data][image]
    // components[0].data.image
    // data.image
    // components[0][image]
    // etc.
    const candidates = [
      `components[${index}][data][image]`,
      `components[${index}].data.image`,
      `components[${index}][image]`,
      `data.image`,
      `image`,
    ];

    // 1) buscar por nomes exatos
    for (const name of candidates) {
      const found = files.find((f) => f.fieldname === name);
      if (found) return found;
    }

    // 2) buscar por data.id se presente (campo id do component.data)
    const dataId = dto?.data?.id;
    if (dataId) {
      const found = files.find(
        (f) => f.fieldname.includes(dataId) || f.originalname.includes(dataId),
      );
      if (found) return found;
    }

    // 3) se não achar por nome, tentar pela posição: assumir que ordem dos arquivos corresponde aos components
    // isso é arriscado, mas um fallback útil
    if (files[index]) return files[index];

    // último recurso: procurar qualquer arquivo cujo fieldname contenha 'data' e 'image'
    const fallback = files.find((f) => /data.*image/i.test(f.fieldname));
    if (fallback) return fallback;

    return undefined;
  }

  async bulkCreateOrUpdate(
    components: CreateComponentDto[],
    pageId: string,
    files?: Express.Multer.File[],
  ) {
    try {
      const idsList = components.map((c) => c.id);

      // Apaga os ausentes e grava o resto atomicamente: uma falha no meio
      // não deixa a página pela metade.
      await this.componentRepository.manager.transaction(async (manager) => {
        const repo = manager.getRepository(Component);
        await repo.delete(
          idsList.length > 0 ? { pageId, id: Not(In(idsList)) } : { pageId },
        );
        if (idsList.length > 0) {
          await repo.upsert(
            components.map((c) => this.toRow(c, pageId)),
            ['id'],
          );
        }
      });

      const allComponents = await this.componentRepository.find({
        where: { id: In(idsList) },
        relations: ['data', 'data.products', 'data.products.images'],
      });

      const mapComponents = new Map(allComponents.map((c) => [c.id, c]));

      for (let i = 0; i < components.length; i++) {
        const dto = components[i];
        const component = mapComponents.get(dto.id);
        const data = dto.data;

        if (!component) {
          console.warn(`Componente ${dto.id} não encontrado após salvar`);
          continue;
        }

        if (component.data) continue;

        if (data) {
          const entity = this.componentDataRepository.create({
            id: data.id,
            type: data.type,
            component: { id: component.id },
          });

          const fileForThis = this.findFileForComponent(dto, i, files);
          if (fileForThis) {
            entity.image = fileForThis.buffer;
          }

          if (data.productIds?.length) {
            entity.products = await this.componentDataRepository.manager
              .getRepository(Product)
              .findBy({ id: In(data.productIds) });
          }

          await this.componentDataRepository.save(entity);
          component.data = entity;
        }
      }

      return this.convertMany(allComponents);
    } catch (err) {
      console.error(err);
      throw err;
    }
  }

  /**
   * create agora aceita arquivos (files array) — o controller passa o files recebidos.
   * Ele busca o arquivo correspondente (data.image ou data.id) e salva no component.data.image
   */
  async create(dto: CreateComponentDto, files?: Express.Multer.File[]) {
    const rows = await this.createOrUpdateExplicitQuery(dto);
    const returned = Array.isArray(rows) ? rows[0] : rows;

    const component = await this.componentRepository.findOne({
      where: { id: returned.id },
      relations: ['data', 'data.products', 'data.products.images'],
    });

    if (!component) throw new NotFoundException();

    const { data } = dto;

    // localizar arquivo para esse component (create single -> index 0)
    const fileForThis = this.findFileForComponent(dto, 0, files);

    if (!component.data) {
      const newData = this.componentDataRepository.create({
        id: data?.id,
        type: data?.type || '',
        component,
        products: [],
      });

      // SALVAR IMAGEM NO COMPONENT_DATA (se houver)
      if (fileForThis) {
        newData.image = fileForThis.buffer;
      } else if (data?.imageBase64) {
        // fallback: se front mandou base64 no campo data.imageBase64
        const base64 = data.imageBase64.replace(/^data:image\/\w+;base64,/, '');
        newData.image = Buffer.from(base64, 'base64');
      }

      if (data?.productIds?.length) {
        newData.products = await this.componentDataRepository.manager
          .getRepository(Product)
          .findBy({ id: In(data.productIds) });
      }

      await this.componentDataRepository.save(newData);
      component.data = newData;
    } else {
      const existing = component.data;

      existing.type = data?.type ?? '';

      // se foi enviada imagem, sobrescreve a existente (comportamento opcional — me diga se não quiser sobrescrever)
      if (fileForThis) {
        existing.image = fileForThis.buffer;
      } else if (data?.imageBase64) {
        const base64 = data.imageBase64.replace(/^data:image\/\w+;base64,/, '');
        existing.image = Buffer.from(base64, 'base64');
      }

      if (data?.productIds?.length) {
        existing.products = await this.componentDataRepository.manager
          .getRepository(Product)
          .findBy({ id: In(data.productIds) });
      } else {
        existing.products = [];
      }

      await this.componentDataRepository.save(existing);
    }

    const final = await this.componentRepository.findOne({
      where: { id: component.id },
      relations: ['data', 'data.products', 'data.products.images'],
    });

    return this.convertImages(final as Component);
  }

  async findAll() {
    const list = await this.componentRepository.find({
      relations: ['data', 'data.products', 'data.products.images'],
    });

    return this.convertMany(list);
  }

  async findOne(id: string) {
    const component = await this.componentRepository.findOne({
      where: { id },
      relations: ['data', 'data.products', 'data.products.images'],
    });

    if (!component) throw new NotFoundException();

    return this.convertImages(component);
  }

  async update(id: string, updateComponentDto: UpdateComponentDto) {
    const component = await this.componentRepository.findOne({
      where: { id },
    });

    if (!component) throw new NotFoundException();

    const updated = {
      ...component,
      ...updateComponentDto,
      props:
        typeof updateComponentDto.props === 'object'
          ? updateComponentDto.props
          : updateComponentDto.props,
    };

    await this.componentRepository.save(updated);

    return this.findOne(id);
  }

  async remove(id: string) {
    try {
      const component = await this.componentRepository.findOne({
        where: { id },
      });

      if (!component) throw new NotFoundException();

      await this.componentRepository.delete(id);

      return { message: 'Componente removido com sucesso' };
    } catch (e) {
      console.log(e);
    }
  }
}
