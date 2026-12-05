import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Plan } from './entities/plan.entity';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';

const TTL = 3600;

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    private readonly cache: CacheService,
  ) {}

  async create(dto: CreatePlanDto): Promise<Plan> {
    const plan = await this.planRepository.save(
      this.planRepository.create(dto),
    );
    await this.cache.invalidate(CacheGroups.plans());
    return plan;
  }

  /**
   * Lista pública: só os planos. Antes carregava `sellers` e expunha os
   * vendedores de cada plano numa rota aberta.
   */
  findAll(): Promise<Plan[]> {
    return this.cache.getOrSet(CacheGroups.plans(), ['all'], TTL, () =>
      this.planRepository.find({ order: { price: 'ASC' } }),
    );
  }

  async findOne(id: string): Promise<Plan> {
    const plan = await this.planRepository.findOne({ where: { id } });
    // antes: Error comum → 500
    if (!plan) throw new NotFoundException('Plano não encontrado');
    return plan;
  }

  async update(id: string, dto: UpdatePlanDto): Promise<Plan> {
    const plan = await this.findOne(id);
    const saved = await this.planRepository.save(
      this.planRepository.merge(plan, dto),
    );
    await this.cache.invalidate(CacheGroups.plans());
    return saved;
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.planRepository.delete(id);
    await this.cache.invalidate(CacheGroups.plans());
  }
}
