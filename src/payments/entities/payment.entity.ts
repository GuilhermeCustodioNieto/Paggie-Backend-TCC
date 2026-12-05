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
import { decimalColumn } from 'src/config/database/decimal.transformer';
import { Order } from 'src/orders/entities/order.entity';

export enum PaymentProvider {
  MERCADO_PAGO = 'MERCADO_PAGO',
}

/** Status normalizado do pagamento (o do provedor fica em `providerStatus`). */
export enum PaymentStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

/** Uma tentativa de pagamento de um pedido (Checkout Pro). */
@Entity('tb_payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @ManyToOne(() => Order, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({
    type: 'varchar',
    length: 30,
    default: PaymentProvider.MERCADO_PAGO,
  })
  provider: PaymentProvider;

  /** Agrupa os pedidos pagos juntos; vai como `external_reference` ao MP. */
  @Index()
  @Column({ type: 'uuid', name: 'checkout_id' })
  checkoutId: string;

  /** Id da preferência do Checkout Pro. */
  @Index()
  @Column({ type: 'varchar', length: 255, name: 'preference_id' })
  preferenceId: string;

  /** Id do pagamento no provedor (chega pelo webhook). */
  @Index({ unique: true, where: '"provider_payment_id" IS NOT NULL' })
  @Column({
    type: 'varchar',
    length: 255,
    name: 'provider_payment_id',
    nullable: true,
  })
  providerPaymentId: string | null;

  @Column({ type: 'varchar', length: 20, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Column({
    type: 'varchar',
    length: 50,
    name: 'provider_status',
    nullable: true,
  })
  providerStatus: string | null;

  @Column(decimalColumn())
  amount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
