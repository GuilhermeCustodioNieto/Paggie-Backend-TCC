import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateProductReviewDto } from './dto/create-product-review.dto';
import { UpdateProductReviewDto } from './dto/update-product-review.dto';
import { ListProductReviewsDto } from './dto/list-product-reviews.dto';
import { ProductReview } from './entities/product-review.entity';
import { OrderItem } from '../order-item/entities/order-item.entity';
import { OrderStatus } from '../orders/entities/order.entity';
import { ContentInvalidator } from '../cache/content-invalidator';
import { paginated, Paginated, skipOf } from '../common/pagination';

/** Avaliação como aparece em público: sem dados do comprador além do 1º nome. */
export interface PublicProductReview {
  id: string;
  rate: number;
  description: string;
  date: Date;
  author: string;
}

@Injectable()
export class ProductReviewsService {
  constructor(
    @InjectRepository(ProductReview)
    private readonly reviews: Repository<ProductReview>,
    @InjectRepository(OrderItem)
    private readonly orderItems: Repository<OrderItem>,
    private readonly invalidator: ContentInvalidator,
  ) {}

  /**
   * Só quem recebeu o produto avalia: item de pedido próprio (checado no
   * controller), pedido DELIVERED, uma avaliação por item.
   */
  async create(dto: CreateProductReviewDto): Promise<ProductReview> {
    const item = await this.orderItems.findOne({
      where: { id: dto.idOrderItem },
      relations: { order: true, review: true },
    });
    if (!item) throw new NotFoundException('Item de pedido não encontrado');
    if (item.order.status !== OrderStatus.DELIVERED) {
      throw new ConflictException(
        'Só é possível avaliar depois de confirmar o recebimento do pedido',
      );
    }
    if (item.review) throw new ConflictException('Este item já foi avaliado');

    const saved = await this.reviews.save(
      this.reviews.create({
        description: dto.description,
        rate: dto.rate,
        data: new Date(),
        product: item.produto,
        orderItem: item,
      }),
    );
    await this.invalidator.productsById([item.produto.id]);
    return this.findOne(saved.id);
  }

  /** Avaliações de um produto, paginadas, mais novas primeiro. */
  async listByProduct(
    query: ListProductReviewsDto,
  ): Promise<Paginated<PublicProductReview> & { average: number | null }> {
    const [rows, total] = await this.reviews.findAndCount({
      where: { product: { id: query.productId } },
      relations: { orderItem: { order: { user: true } } },
      order: { data: 'DESC' },
      skip: skipOf(query),
      take: query.limit,
    });
    const [{ average }] = await this.reviews.manager.query<
      { average: string | null }[]
    >(
      'SELECT AVG(rate) AS average FROM tb_product_reviews WHERE "productId" = $1',
      [query.productId],
    );
    return {
      ...paginated(rows.map(toPublicReview), total, query),
      average: average === null ? null : Math.round(Number(average) * 10) / 10,
    };
  }

  async findOne(id: string): Promise<ProductReview> {
    const review = await this.reviews.findOne({
      where: { id },
      relations: { product: true },
    });
    if (!review) {
      throw new NotFoundException('Avaliação de produto não encontrada');
    }
    return review;
  }

  async update(id: string, dto: UpdateProductReviewDto) {
    const review = await this.findOne(id);
    const saved = await this.reviews.save(this.reviews.merge(review, dto));
    await this.invalidator.productsById([review.product.id]);
    return saved;
  }

  async remove(id: string): Promise<void> {
    const review = await this.findOne(id);
    await this.reviews.delete(id);
    await this.invalidator.productsById([review.product.id]);
  }
}

function toPublicReview(review: ProductReview): PublicProductReview {
  const name = review.orderItem?.order?.user?.name ?? '';
  return {
    id: review.id,
    rate: review.rate,
    description: review.description,
    date: review.data,
    author: name.split(' ')[0] || 'Cliente',
  };
}
