import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccessLevel } from './entities/access-level.entity';

@Injectable()
export class AccessLevelService {
  constructor(
    @InjectRepository(AccessLevel)
    private readonly repo: Repository<AccessLevel>,
  ) {}

  async findAll(): Promise<AccessLevel[]> {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: string): Promise<AccessLevel> {
    const level = await this.repo.findOne({ where: { id } });
    if (!level) throw new NotFoundException('Nível de acesso não encontrado');
    return level;
  }
}
