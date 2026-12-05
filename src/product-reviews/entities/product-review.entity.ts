import { OrderItem } from 'src/order-item/entities/order-item.entity';
import { Product } from 'src/products/entities/product.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('tb_product_reviews')
export class ProductReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  description: string;

  @Column()
  rate: number;

  @Column()
  data: Date;

  @Index()
  @ManyToOne(() => Product, (product) => product.reviews, {
    onDelete: 'CASCADE',
  })
  product: Product;

  @OneToOne(() => OrderItem, (orderItem) => orderItem.review, {
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  orderItem: OrderItem;
}
