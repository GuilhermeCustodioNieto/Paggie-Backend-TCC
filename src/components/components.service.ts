import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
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

  async createOrUpdateExplicitQuery(dto: CreateComponentDto) {
    const { id, parentId, componentName, x, y, width, height, pageId, props } =
      dto;

    const propsJson = JSON.stringify(props).replace(/'/g, "''");

    const sql = `
      MERGE INTO Component AS Target
      USING (SELECT '${id}' AS id) AS Source
      ON Target.id = Source.id
      WHEN MATCHED THEN
          UPDATE SET
              parentId = ${parentId ? `'${parentId}'` : 'NULL'},
              componentName = '${componentName}',
              x = ${x},
              y = ${y},
              width = ${width},
              height = ${height},
              pageId = '${pageId}',
              props = '${propsJson}'
      WHEN NOT MATCHED THEN
          INSERT (id, parentId, componentName, x, y, width, height, pageId, props)
          VALUES (
              '${id}',
              ${parentId ? `'${parentId}'` : 'NULL'},
              '${componentName}',
              ${x},
              ${y},
              ${width},
              ${height},
              '${pageId}',
              '${propsJson}'
          )
      OUTPUT inserted.*;
    `;

    return this.componentRepository.query(sql);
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
      const idsDoBody = components.map((c) => `'${c.id}'`).join(', ');

      await this.componentRepository.query(`
      DELETE FROM Component
      WHERE pageId = '${pageId}'
        ${components.length > 0 ? `AND id NOT IN (${idsDoBody})` : ''}
    `);

      const mergeValues = components
        .map((c) => {
          const propsJson = JSON.stringify(c.props).replace(/'/g, "''");
          return `
          SELECT
            '${c.id}' AS id,
            ${c.parentId ? `'${c.parentId}'` : 'NULL'} AS parentId,
            '${c.componentName}' AS componentName,
            ${c.x} AS x,
            ${c.y} AS y,
            ${c.width} AS width,
            ${c.height} AS height,
            '${pageId}' AS pageId,
            '${propsJson}' AS props
        `;
        })
        .join(' UNION ALL ');

      const mergeSql = `
      MERGE INTO Component AS Target
      USING (${mergeValues}) AS Source
      ON Target.id = Source.id
      WHEN MATCHED THEN
        UPDATE SET
          parentId = Source.parentId,
          componentName = Source.componentName,
          x = Source.x,
          y = Source.y,
          width = Source.width,
          height = Source.height,
          pageId = Source.pageId,
          props = Source.props
      WHEN NOT MATCHED THEN
        INSERT (id, parentId, componentName, x, y, width, height, pageId, props)
        VALUES (Source.id, Source.parentId, Source.componentName, Source.x, Source.y, Source.width, Source.height, Source.pageId, Source.props)
      OUTPUT inserted.id;
    `;

      const mergedIds = await this.componentRepository.query(mergeSql);
      const idsList = mergedIds.map((x) => x.id);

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
          console.warn(`Componente ${dto.id} não encontrado após MERGE`);
          continue;
        }

        if (component.data) continue;

        if (data) {
          let entity = this.componentDataRepository.create({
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
    // rows via MERGE
    const rows = await this.createOrUpdateExplicitQuery(dto);
    const returned = Array.isArray(rows) ? rows[0] : rows;

    let component = await this.componentRepository.findOne({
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
