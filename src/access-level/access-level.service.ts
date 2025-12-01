import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccessLevel } from './entities/access-level.entity';

@Injectable()
export class AccessLevelService implements OnModuleInit {
  constructor(
    @InjectRepository(AccessLevel)
    private readonly repo: Repository<AccessLevel>,
  ) {}

  async onModuleInit() {
    await this.seedAccessLevels();
  }

  private async seedAccessLevels() {
    const defaults = ['COMMON', 'ADMIN', 'SELLER'];

    for (const name of defaults) {
      const exists = await this.repo.findOne({ where: { name } });
      if (!exists) {
        await this.repo.save({ name });
      }
    }
  }

  async findAll(): Promise<AccessLevel[]> {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: string): Promise<AccessLevel> {
    const level = await this.repo.findOne({ where: { id } });
    if (!level) throw new NotFoundException('Nível de acesso não encontrado');
    return level;
  }
}
