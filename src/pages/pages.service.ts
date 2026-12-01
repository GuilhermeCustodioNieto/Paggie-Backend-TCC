import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePageDto } from './dto/create-page.dto';
import { UpdatePageDto } from './dto/update-page.dto';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Page } from './entities/page.entity';
import { TypePage } from './entities/TypePage';
import { Component } from 'src/components/entities/component.entity';

@Injectable()
export class PagesService {
  constructor(
    @InjectRepository(Page)
    private readonly pageRepository: Repository<Page>,

    @InjectRepository(Component)
    private readonly componentRepository: Repository<Component>,
  ) {}

  async create(createPageDto: CreatePageDto) {
    const page = this.pageRepository.create({
      ...createPageDto,
      slug: 'site.html',
    });

    return this.pageRepository.save(page);
  }

  // --------------------------------------------------
  // GET /pages  → retorna pages + components[]
  // --------------------------------------------------
  async findAll(siteId?: string) {
    const pages = await this.pageRepository.find({
      where: siteId ? { site: { id: siteId } } : {},
    });

    const result = await Promise.all(
      pages.map(async (page) => {
        const components = await this.componentRepository.find({
          where: { pageId: page.id },
          relations: ['data'],
        });

        return { ...page, components };
      }),
    );

    return result;
  }

  // --------------------------------------------------
  // GET /pages/:id → retorna page + components[]
  // --------------------------------------------------
  async findOne(id: string) {
    const page = await this.pageRepository.findOne({ where: { id } });

    if (!page) {
      throw new NotFoundException('Página não encontrada');
    }

    const components = await this.componentRepository.find({
      where: { pageId: id },
      relations: ['data'],
    });

    return {
      ...page,
      components,
    };
  }

  async findByType(type: TypePage) {
    const page = await this.pageRepository.findOne({ where: { type } });

    if (!page) {
      throw new NotFoundException('Página não encontrada');
    }

    return page;
  }

  async update(id: string, updatePageDto: UpdatePageDto) {
    const page = await this.pageRepository.preload({ id, ...updatePageDto });

    if (!page) {
      throw new NotFoundException(`Página com ID ${id} não encontrada`);
    }

    return this.pageRepository.save(page);
  }

  async remove(id: string) {
    const page = await this.findOne(id);
    return this.pageRepository.remove(page);
  }
}
