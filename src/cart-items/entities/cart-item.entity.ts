import { decimalColumn } from 'src/config/database/decimal.transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Cart } from 'src/cart/entities/cart.entity';
import { Product } from 'src/products/entities/product.entity';

@Entity('tb_cart_items')
export class CartItem {
  @ApiProperty({ example: 'uuid-do-item' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 2 })
  @Column('int')
  quantity: number;

  @ApiProperty({ example: 99.9 })
  @Column(decimalColumn({ name: 'unit_price' }))
  unitPrice: number;

  @Index()
  @ManyToOne(() => Cart, (cart) => cart.items, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  @ManyToOne(() => Product, {
    eager: true,
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
