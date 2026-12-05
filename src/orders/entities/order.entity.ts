import { decimalColumn } from 'src/config/database/decimal.transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { OrderItem } from '../../order-item/entities/order-item.entity';
import { Address } from 'src/user/entities/address.entity';
import { Business } from 'src/business/entities/business.entity';

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentMethod {
  PIX = 'PIX',
  CREDIT_CARD = 'CREDIT_CARD',
  DEBIT_CARD = 'DEBIT_CARD',
  BOLETO = 'BOLETO',
  /** Checkout Pro do Mercado Pago (Pix, cartão ou boleto escolhidos lá). */
  MERCADO_PAGO = 'MERCADO_PAGO',
  /** Combinado direto com o vendedor pelo WhatsApp. */
  TO_ARRANGE = 'TO_ARRANGE',
}

@Entity('tb_orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Sem eager: carregar o comprador só quando preciso, sem dados sensíveis [S09].
  @Index()
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Total = produtos + frete. */
  @Column(decimalColumn({ name: 'total_amount' }))
  totalAmount: number;

  /** Frete deste envio, calculado no servidor [S15/B07]. */
  @Column(decimalColumn({ default: 0 }))
  freight: number;

  @Column({
    type: 'simple-enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status: OrderStatus;

  @Column({
    type: 'simple-enum',
    enum: PaymentMethod,
  })
  paymentMethod: PaymentMethod;

  @ManyToOne(() => Address, (address) => address.order, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn()
  address: Address;

  /** Código de rastreio, obrigatório para marcar como enviado [B09]. */
  @Column({
    name: 'tracking_code',
    type: 'varchar',
    length: 60,
    nullable: true,
  })
  trackingCode: string | null;

  /** Transportadora / forma de entrega (Correios, motoboy, retirada...). */
  @Column({ type: 'varchar', length: 60, nullable: true })
  carrier: string | null;

  @Column({ name: 'shipped_at', type: 'timestamptz', nullable: true })
  shippedAt: Date | null;

  /**
   * Confirmação de entrega pelo comprador. O valor do pedido só é liberado
   * ao vendedor depois dela [B09].
   */
  @Column({ name: 'delivered_at', type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];

  @Index()
  @ManyToOne(() => Business, (business) => business.orders, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'business_id' })
  business: Business;
}
