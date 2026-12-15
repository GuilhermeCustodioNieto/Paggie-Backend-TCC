import { findPage, PaginationQueryDto } from 'src/common/pagination';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateBusinessReportDto } from './dto/create-business-report.dto';
import { UpdateBusinessReportDto } from './dto/update-business-report.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { BusinessReport } from './entities/business-report.entity';
import { Repository } from 'typeorm';

@Injectable()
export class BusinessReportService {
  constructor(
    @InjectRepository(BusinessReport)
    private readonly businessReportRepository: Repository<BusinessReport>,
  ) {}

  async create(createBusinessReportDto: CreateBusinessReportDto) {
    const existing = await this.businessReportRepository.findOne({
      where: {
        author: { id: createBusinessReportDto.authorId },
        business: { id: createBusinessReportDto.businessId },
      },
    });

    // antes: Error comum → 500 e mensagem de "avaliação"
    if (existing) {
      throw new ConflictException('Você já denunciou esta loja');
    }

    const report = this.businessReportRepository.create({
      ...createBusinessReportDto,
      date: new Date(),
      author: { id: createBusinessReportDto.authorId },
      business: { id: createBusinessReportDto.businessId },
    });

    return this.businessReportRepository.save(report);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.businessReportRepository, q, {
      relations: ['business', 'author'],
      order: { id: 'ASC' },
    });
  }

  async findOne(id: string) {
    const businessReport = await this.businessReportRepository.findOneBy({
      id,
    });

    if (!businessReport)
      throw new NotFoundException('Avaliação de negócio não encontrada');

    return businessReport;
  }

  async update(id: string, updateBusinessReportDto: UpdateBusinessReportDto) {
    const businessReport = await this.findOne(id);

    if (!businessReport)
      throw new NotFoundException('Avaliação de negócio não encontrada');

    this.businessReportRepository.merge(
      businessReport,
      updateBusinessReportDto,
    );

    return this.businessReportRepository.save(businessReport);
  }

  async remove(id: string) {
    const businessReport = await this.findOne(id);

    if (!businessReport)
      throw new NotFoundException('Avaliação de negócio não encontrada');

    return this.businessReportRepository.delete(id);
  }
}
