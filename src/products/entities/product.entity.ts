import { decimalColumn } from 'src/config/database/decimal.transformer';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { Business } from 'src/business/entities/business.entity';
import { ProductImage } from './product-images.entity';
import { ProductReview } from 'src/product-reviews/entities/product-review.entity';

@Entity('tb_products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column(decimalColumn({ nullable: false, name: 'preco' }))
  price: number;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  name: string;

  @Column({ type: 'varchar', length: 1000, nullable: true, name: 'descricao' })
  description: string;

  @OneToMany(() => ProductImage, (image) => image.product, { cascade: true })
  images: ProductImage[];

  @Column({ type: 'int', default: 0, name: 'quantidade' })
  quantity: number;

  @Column({ type: 'float', name: 'media_avaliacoes', default: 0 })
  ratingsAverage: number;

  @Column({ type: 'simple-array', nullable: true, name: 'tipoProduto' })
  productTypes: string[];

  @Column({ type: 'float', nullable: true, name: 'altura' })
  height: number;

  @Column({ type: 'float', nullable: true, name: 'peso' })
  weight: number;

  @Column({ type: 'float', nullable: true, name: 'largura' })
  width: number;

  @Index()
  @ManyToOne(() => Business, (business) => business.products, {
    onDelete: 'CASCADE',
  })
  business: Business;

  @OneToMany(() => ProductReview, (reviews) => reviews.product)
  reviews: ProductReview[];
}
