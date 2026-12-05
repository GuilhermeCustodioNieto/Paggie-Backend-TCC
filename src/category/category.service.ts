import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';

/** Categorias mudam raramente: cache longo, invalidado em toda escrita. */
const TTL = 3600;

@Injectable()
export class CategoryService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    private readonly cache: CacheService,
  ) {}

  async create(dto: CreateCategoryDto) {
    if (await this.categoryRepository.existsBy({ name: dto.name })) {
      // antes: Error comum → 500
      throw new ConflictException('Categoria já existente');
    }
    const saved = await this.categoryRepository.save(
      this.categoryRepository.create(dto),
    );
    await this.invalidate();
    return saved;
  }

  findAll(): Promise<Category[]> {
    return this.cache.getOrSet(CacheGroups.categories(), ['all'], TTL, () =>
      this.categoryRepository.find({ order: { name: 'ASC' } }),
    );
  }

  async findOne(id: string): Promise<Category> {
    const category = await this.categoryRepository.findOneBy({ id });
    if (!category) throw new NotFoundException('Categoria não encontrada');
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.findOne(id);
    if (
      dto.name &&
      dto.name !== category.name &&
      (await this.categoryRepository.existsBy({ name: dto.name }))
    ) {
      throw new ConflictException('Categoria já existente');
    }
    const saved = await this.categoryRepository.save(
      this.categoryRepository.merge(category, dto),
    );
    await this.invalidate();
    return saved;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.categoryRepository.delete(id);
    await this.invalidate();
  }

  /** Vitrine e sites mostram nomes de categoria. */
  private invalidate() {
    return this.cache.invalidate(
      CacheGroups.categories(),
      CacheGroups.storefront(),
    );
  }
}
