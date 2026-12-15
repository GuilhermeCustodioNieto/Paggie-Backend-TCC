import { findPage, PaginationQueryDto } from 'src/common/pagination';
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateReportDto } from './dto/create-report.dto';
import { UpdateReportDto } from './dto/update-report.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Report } from './entities/report.entity';
import { Product } from '../products/entities/product.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../order-item/entities/order-item.entity';
import { User } from '../user/entities/user.entity';

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(Report) private readonly reportRepo: Repository<Report>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  async create(userId: string, dto: CreateReportDto) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const product = await this.productRepo.findOne({
      where: { id: dto.productId },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');

    const purchased = await this.orderItemRepo
      .createQueryBuilder('item')
      .innerJoin('item.order', 'order')
      .where('order.user_id = :userId', { userId })
      .andWhere('item.product_id = :productId', { productId: dto.productId })
      .getExists();

    if (!purchased) {
      throw new ForbiddenException(
        'Apenas quem comprou o produto pode denunciar',
      );
    }

    const report = this.reportRepo.create({
      user,
      product,
      reason: dto.reason,
    });
    return this.reportRepo.save(report);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.reportRepo, q, {
      order: { createdAt: 'DESC', id: 'ASC' },
    });
  }

  async findOne(id: string) {
    const report = await this.reportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Denúncia não encontrada');
    return report;
  }

  async update(id: string, updateReportDto: UpdateReportDto) {
    const report = await this.findOne(id);
    Object.assign(report, updateReportDto);
    return this.reportRepo.save(report);
  }

  async remove(id: string) {
    const report = await this.findOne(id);
    await this.reportRepo.remove(report);
    return { deleted: true };
  }
}
