import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateBusinessEvaluationDto } from './dto/create-business-evaluation.dto';
import { UpdateBusinessEvaluationDto } from './dto/update-business-evaluation.dto';
import { ListBusinessEvaluationsDto } from './dto/list-business-evaluations.dto';
import { BusinessEvaluation } from './entities/business-evaluation.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { ContentInvalidator } from '../cache/content-invalidator';
import { paginated, Paginated, skipOf } from '../common/pagination';

export interface PublicEvaluation {
  id: string;
  note: number;
  description: string;
  date: Date;
  author: string;
}

@Injectable()
export class BusinessEvaluationService {
  constructor(
    @InjectRepository(BusinessEvaluation)
    private readonly evaluations: Repository<BusinessEvaluation>,
    @InjectRepository(Order)
    private readonly orders: Repository<Order>,
    private readonly invalidator: ContentInvalidator,
  ) {}

  /** Uma avaliação por cliente, e só de quem recebeu um pedido da loja. */
  async create(dto: CreateBusinessEvaluationDto & { valuerId: string }) {
    const bought = await this.orders.exists({
      where: {
        user: { id: dto.valuerId },
        business: { id: dto.businessId },
        status: OrderStatus.DELIVERED,
      },
    });
    if (!bought) {
      throw new ForbiddenException(
        'Só clientes com pedido entregue podem avaliar a loja',
      );
    }
    const existing = await this.evaluations.exists({
      where: { valuer: { id: dto.valuerId }, business: { id: dto.businessId } },
    });
    // antes: Error comum → 500
    if (existing) throw new ConflictException('Você já avaliou esta loja');

    const saved = await this.evaluations.save(
      this.evaluations.create({
        description: dto.description,
        note: dto.note,
        date: new Date(),
        valuer: { id: dto.valuerId },
        business: { id: dto.businessId },
      }),
    );
    await this.invalidator.siteOfBusiness(dto.businessId);
    return this.findOne(saved.id);
  }

  /** Lista pública por negócio: sem e-mail nem dados do avaliador. */
  async listByBusiness(
    query: ListBusinessEvaluationsDto,
  ): Promise<Paginated<PublicEvaluation>> {
    const [rows, total] = await this.evaluations.findAndCount({
      where: { business: { id: query.businessId } },
      relations: { valuer: true },
      order: { date: 'DESC' },
      skip: skipOf(query),
      take: query.limit,
    });
    return paginated(
      rows.map((e) => ({
        id: e.id,
        note: e.note,
        description: e.description,
        date: e.date,
        author: (e.valuer?.name ?? '').split(' ')[0] || 'Cliente',
      })),
      total,
      query,
    );
  }

  async findOne(id: string): Promise<BusinessEvaluation> {
    const evaluation = await this.evaluations.findOne({
      where: { id },
      relations: { business: true },
    });
    if (!evaluation) {
      throw new NotFoundException('Avaliação de negócio não encontrada');
    }
    return evaluation;
  }

  async update(id: string, dto: UpdateBusinessEvaluationDto) {
    const evaluation = await this.findOne(id);
    const saved = await this.evaluations.save(
      this.evaluations.merge(evaluation, dto),
    );
    await this.invalidator.siteOfBusiness(evaluation.business.id);
    return saved;
  }

  async remove(id: string): Promise<void> {
    const evaluation = await this.findOne(id);
    await this.evaluations.delete(id);
    await this.invalidator.siteOfBusiness(evaluation.business.id);
  }
}
