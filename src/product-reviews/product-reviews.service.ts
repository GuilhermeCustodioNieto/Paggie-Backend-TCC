import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateProductReviewDto } from './dto/create-product-review.dto';
import { UpdateProductReviewDto } from './dto/update-product-review.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ProductReview } from './entities/product-review.entity';
import { Repository } from 'typeorm';
import { OrderItem } from 'src/order-item/entities/order-item.entity';

@Injectable()
export class ProductReviewsService {
  constructor(
    @InjectRepository(ProductReview)
    private readonly productReviewRepository: Repository<ProductReview>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
  ) {}
  async create(createProductReviewDto: CreateProductReviewDto) {
    const orderItem = await this.orderItemRepository.findOne({
      where: { id: createProductReviewDto.idOrderItem },
    });

    if (!orderItem) {
      throw new NotFoundException('Item de pedido não encontrado');
    }

    const product = orderItem.produto;

    const productReview = this.productReviewRepository.create({
      ...createProductReviewDto,
      product: product,
      orderItem: orderItem,
    });

    return await this.productReviewRepository.save(productReview);
  }

  findAll() {
    return this.productReviewRepository.find({ relations: ['product'] });
  }

  async findOne(id: string) {
    const productReview = await this.productReviewRepository.findOne({
      where: { id },
      relations: ['product'],
    });

    if (!productReview)
      throw new NotFoundException('Avaliação de produto não encontrada');
    return productReview;
  }

  async update(id: string, updateProductReviewDto: UpdateProductReviewDto) {
    const productReview = await this.findOne(id);
    if (!productReview) {
      return new NotFoundException('Avaliação de produto não encontrada');
    }

    this.productReviewRepository.merge(productReview, updateProductReviewDto);
    return this.productReviewRepository.save(productReview);
  }

  async remove(id: string) {
    const productReview = await this.findOne(id);
    if (!productReview) {
      return new NotFoundException('Avaliação de produto não encontrada');
    }

    return this.productReviewRepository.delete({ id });
  }
}
