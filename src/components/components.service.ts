import { findPage, PaginationQueryDto } from 'src/common/pagination';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { Component } from './entities/component.entity';
import {
  ComponentDataInputDto,
  CreateComponentDto,
} from './dto/create-component.dto';
import { UpdateComponentDto } from './dto/update-component.dto';
import { ComponentData } from '../component-data/entities/component-data.entity';
import { Product } from '../products/entities/product.entity';
import { Page } from '../pages/entities/page.entity';
import { ImageService } from '../storage/image.service';
import { ContentInvalidator } from '../cache/content-invalidator';
import { PlanLimitsService } from '../plans/plan-limits.service';

/** Relações que o editor e o render público precisam (sem blobs). */
export const COMPONENT_RELATIONS = {
  data: { products: { images: true } },
} as const;

export interface BulkSaveResult {
  /** Nova versão da página: mande-a no próximo save (`version`). */
  version: number;
  components: Component[];
}

@Injectable()
export class ComponentsService {
  constructor(
    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,

    @InjectRepository(ComponentData)
    private readonly componentDataRepository: Repository<ComponentData>,

    private readonly images: ImageService,
    private readonly invalidator: ContentInvalidator,
    private readonly limits: PlanLimitsService,
  ) {}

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

  /** Arquivo enviado para o componente: `data.imageField` ou `file_<índice>`. */
  private fileFor(
    dto: CreateComponentDto,
    index: number,
    files: Map<string, Express.Multer.File>,
  ): Express.Multer.File | undefined {
    return files.get(dto.data?.imageField ?? `file_${index}`);
  }

  /**
   * Salva a página inteira do editor: apaga os componentes ausentes e faz
   * upsert do resto, tudo em uma transação com a página travada.
   *
   * Com `expectedVersion`, recusa (409) se outra aba/sessão salvou antes —
   * evita que um save atrasado apague o trabalho mais novo [B13].
   */
  async bulkCreateOrUpdate(
    components: CreateComponentDto[],
    pageId: string,
    files: Express.Multer.File[] = [],
    expectedVersion?: number,
  ): Promise<BulkSaveResult> {
    await this.limits.assertComponents(pageId, components.length);
    const byField = new Map(files.map((f) => [f.fieldname, f]));

    // Uploads antes da transação (rede fora do lock); desfeitos se ela falhar.
    const uploaded = new Map<string, string>();
    for (const [index, dto] of components.entries()) {
      const file = this.fileFor(dto, index, byField);
      if (dto.data && file) {
        uploaded.set(
          dto.id,
          await this.images.upload('component', file.buffer),
        );
      }
    }

    const obsoleteKeys: (string | null)[] = [];
    let version: number;
    try {
      version = await this.componentRepository.manager.transaction(
        async (manager) => {
          const page = await manager.findOne(Page, {
            where: { id: pageId },
            lock: { mode: 'pessimistic_write' },
          });
          if (!page) throw new NotFoundException('Página não encontrada');
          if (
            expectedVersion !== undefined &&
            page.version !== expectedVersion
          ) {
            throw new ConflictException({
              message:
                'A página foi alterada em outra aba ou dispositivo. Recarregue para continuar.',
              currentVersion: page.version,
            });
          }

          const ids = components.map((c) => c.id);
          const removed = await manager.find(Component, {
            where: ids.length > 0 ? { pageId, id: Not(In(ids)) } : { pageId },
            relations: { data: true },
          });
          obsoleteKeys.push(...removed.map((c) => c.data?.imageKey ?? null));

          const repo = manager.getRepository(Component);
          await repo.delete(
            ids.length > 0 ? { pageId, id: Not(In(ids)) } : { pageId },
          );
          if (ids.length > 0) {
            await repo.upsert(
              components.map((c) => this.toRow(c, pageId)),
              ['id'],
            );
          }

          for (const dto of components) {
            if (!dto.data) continue;
            const previousKey = await this.saveData(
              manager,
              dto.id,
              dto.data,
              uploaded.get(dto.id),
            );
            if (uploaded.has(dto.id)) obsoleteKeys.push(previousKey);
          }

          page.version += 1;
          await manager.update(Page, page.id, { version: page.version });
          return page.version;
        },
      );
    } catch (error) {
      for (const key of uploaded.values()) await this.images.remove(key);
      throw error;
    }

    for (const key of obsoleteKeys) await this.images.remove(key);
    await this.invalidator.siteOfPage(pageId);

    return {
      version,
      components: await this.componentRepository.find({
        where: { pageId },
        relations: COMPONENT_RELATIONS,
      }),
    };
  }

  /**
   * Cria/atualiza os dados do componente. Produtos só mudam se `productIds`
   * vier no payload; a imagem só muda se houver upload novo.
   * Devolve a chave da imagem anterior (para apagar depois do commit).
   */
  private async saveData(
    manager: EntityManager,
    componentId: string,
    input: ComponentDataInputDto,
    imageKey: string | undefined,
  ): Promise<string | null> {
    const existing = await manager.findOne(ComponentData, {
      where: { component: { id: componentId } },
      relations: { products: true },
    });
    const data =
      existing ??
      manager.create(ComponentData, {
        id: input.id ?? randomUUID(),
        component: { id: componentId } as Component,
        products: [],
      });
    const previousKey = existing?.imageKey ?? null;

    data.type = input.type ?? data.type ?? '';
    if (imageKey) data.imageKey = imageKey;
    if (input.productIds) {
      data.products = input.productIds.length
        ? await manager.findBy(Product, { id: In(input.productIds) })
        : [];
    }
    await manager.save(ComponentData, data);
    return previousKey;
  }

  /** Cria um componente avulso (mesmas regras do save em lote). */
  async create(dto: CreateComponentDto, files: Express.Multer.File[] = []) {
    const isNew = !(await this.componentRepository.existsBy({ id: dto.id }));
    if (isNew) {
      const current = await this.componentRepository.countBy({
        pageId: dto.pageId,
      });
      await this.limits.assertComponents(dto.pageId, current + 1);
    }
    const byField = new Map(files.map((f) => [f.fieldname, f]));
    await this.componentRepository.upsert(this.toRow(dto, dto.pageId), ['id']);
    if (dto.data) {
      const file = this.fileFor(dto, 0, byField);
      const key = file
        ? await this.images.upload('component', file.buffer)
        : undefined;
      const previous = await this.componentRepository.manager.transaction(
        (manager) => this.saveData(manager, dto.id, dto.data!, key),
      );
      if (key) await this.images.remove(previous);
    }
    await this.invalidator.siteOfPage(dto.pageId);
    return this.findOne(dto.id);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.componentRepository, q, {
      relations: COMPONENT_RELATIONS,
      order: { id: 'ASC' },
    });
  }

  async findOne(id: string) {
    const component = await this.componentRepository.findOne({
      where: { id },
      relations: COMPONENT_RELATIONS,
    });
    if (!component) throw new NotFoundException('Componente não encontrado');
    return component;
  }

  async update(id: string, updateComponentDto: UpdateComponentDto) {
    const component = await this.componentRepository.findOne({
      where: { id },
    });
    if (!component) throw new NotFoundException('Componente não encontrado');

    const { data: _data, ...fields } = updateComponentDto;
    void _data;
    await this.componentRepository.save({
      ...component,
      ...fields,
      width:
        fields.width !== undefined ? String(fields.width) : component.width,
      height:
        fields.height !== undefined ? String(fields.height) : component.height,
    });
    await this.invalidator.siteOfPage(component.pageId);
    return this.findOne(id);
  }

  async remove(id: string) {
    const component = await this.componentRepository.findOne({
      where: { id },
      relations: { data: true },
    });
    if (!component) throw new NotFoundException('Componente não encontrado');

    await this.componentRepository.delete(id);
    await this.images.remove(component.data?.imageKey);
    await this.invalidator.siteOfPage(component.pageId);
    return { message: 'Componente removido com sucesso' };
  }
}
