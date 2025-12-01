import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateBusinessEvaluationDto } from './dto/create-business-evaluation.dto';
import { UpdateBusinessEvaluationDto } from './dto/update-business-evaluation.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { BusinessEvaluation } from './entities/business-evaluation.entity';
import { Repository } from 'typeorm';

@Injectable()
export class BusinessEvaluationService {
  constructor(
    @InjectRepository(BusinessEvaluation)
    private readonly businessEvaluationRepository: Repository<BusinessEvaluation>,
  ) {}
  async create(createBusinessEvaluationDto: CreateBusinessEvaluationDto) {
    const existing = await this.businessEvaluationRepository.findOne({
      where: {
        valuer: { id: createBusinessEvaluationDto.valuerId },
        business: { id: createBusinessEvaluationDto.businessId },
      },
    });

    if (existing) {
      throw new Error('Usuário já avaliou este negócio.');
    }

    const evaluation = this.businessEvaluationRepository.create({
      ...createBusinessEvaluationDto,
      date: new Date(),
      valuer: { id: createBusinessEvaluationDto.valuerId },
      business: { id: createBusinessEvaluationDto.businessId },
    });

    return this.businessEvaluationRepository.save(evaluation);
  }

  findAll() {
    return this.businessEvaluationRepository.find({
      relations: ['business', 'valuer'],
    });
  }

  async findOne(id: string) {
    const businessEvaluation =
      await this.businessEvaluationRepository.findOneBy({ id });

    if (!businessEvaluation)
      throw new NotFoundException('Avaliação de negócio não encontrada');

    return businessEvaluation;
  }

  async update(
    id: string,
    updateBusinessEvaluationDto: UpdateBusinessEvaluationDto,
  ) {
    const businessEvaluation = await this.findOne(id);

    if (!businessEvaluation) {
      throw new NotFoundException('Avaliação de negócio não encontrada');
    }

    this.businessEvaluationRepository.merge(
      businessEvaluation,
      updateBusinessEvaluationDto,
    );

    return this.businessEvaluationRepository.save(businessEvaluation);
  }

  async remove(id: string) {
    const businessEvaluation = await this.findOne(id);

    if (!businessEvaluation) {
      throw new NotFoundException('Avaliação de negócio não encontrada');
    }

    return this.businessEvaluationRepository.delete(businessEvaluation);
  }
}
