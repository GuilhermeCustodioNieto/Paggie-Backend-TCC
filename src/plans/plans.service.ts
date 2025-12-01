// plans.service.ts
import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Plan } from './entities/plan.entity';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';

@Injectable()
export class PlansService implements OnModuleInit {
  constructor(
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
  ) {}

  async onModuleInit() {
    await this.seedPlans();
  }

  private async seedPlans() {
    // Assumindo 4 planos padrão: FREE, BASIC, PRO, ENTERPRISE
    const defaults: Partial<
      Plan & { price: number; durationInMonths: number }
    >[] = [
      {
        name: 'Plano Gratuito',
        price: 0.0,
        durationInMonths: 1,
        templatesLimit: 1,
        pagesLimit: 3,
        componentsLimit: 10,
        domainIncluded: false,
        description: 'Até 1 template, Até 3 páginas, Acesso a 10 componentes',
      },
      {
        name: 'Plano Plus',
        price: 29.9,
        durationInMonths: 1,
        templatesLimit: 2,
        pagesLimit: 5,
        componentsLimit: 15,
        domainIncluded: false,
        description: 'Até 2 templates, Até 5 páginas, Acesso a 15 componentes',
      },
    ];

    for (const p of defaults) {
      const exists = await this.planRepository.findOne({
        where: { name: p.name },
      });
      if (!exists) {
        await this.planRepository.save({
          name: p.name,
          price: p.price,
          durationInMonths: p.durationInMonths,
          templatesLimit: p.templatesLimit ?? null,
          pagesLimit: p.pagesLimit ?? null,
          componentsLimit: p.componentsLimit ?? null,
          domainIncluded: p.domainIncluded ?? false,
          description: p.description ?? null,
        });
      }
    }
  }

  create(createPlanDto: CreatePlanDto): Promise<Plan> {
    const plan = this.planRepository.create(createPlanDto);
    return this.planRepository.save(plan);
  }

  findAll(): Promise<Plan[]> {
    return this.planRepository.find({ relations: ['sellers'] });
  }

  async findOne(id: string): Promise<Plan> {
    const plan = await this.planRepository.findOne({
      where: { id },
      relations: ['sellers'],
    });
    if (!plan) {
      throw new Error(`Plan with id ${id} not found`);
    }
    return plan;
  }

  async update(id: string, updatePlanDto: UpdatePlanDto): Promise<Plan> {
    const plan = await this.findOne(id); // já lança erro se não existir
    Object.assign(plan, updatePlanDto);
    return this.planRepository.save(plan);
  }

  async remove(id: string): Promise<void> {
    await this.planRepository.delete(id);
  }
}
