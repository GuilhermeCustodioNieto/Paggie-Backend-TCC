import { decimalColumn } from 'src/config/database/decimal.transformer';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToOne,
  Index,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../../products/entities/product.entity';
import { Order } from '../../orders/entities/order.entity';
import { ProductReview } from 'src/product-reviews/entities/product-review.entity';

@Entity('order_items')
export class OrderItem {
  @ApiProperty({ example: 'uuid-do-item' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ type: () => Product, description: 'Produto associado' })
  // NO ACTION (checado no fim do comando): produto vendido não pode ser
  // apagado sozinho, mas sai junto quando o negócio inteiro é apagado.
  @ManyToOne(() => Product, {
    nullable: false,
    eager: true,
    onDelete: 'NO ACTION',
  })
  @JoinColumn({ name: 'product_id' })
  produto: Product;

  @ApiProperty({ example: 1 })
  @Column('int')
  quantidade: number;
  @ApiProperty({ example: 99.9 })
  @Column(decimalColumn())
  precoUnitario: number;

  @Index()
  @ManyToOne(() => Order, (order) => order.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @OneToOne(() => ProductReview, (review) => review.orderItem, {
    nullable: true,
  })
  review: ProductReview;
}
