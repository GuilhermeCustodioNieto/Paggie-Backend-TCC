import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, In } from 'typeorm';
import {
  Order,
  OrderStatus,
  PaymentMethod,
} from '../orders/entities/order.entity';
import { OrdersService } from '../orders/orders.service';
import { User } from '../user/entities/user.entity';
import { Payment, PaymentStatus } from './entities/payment.entity';
import {
  GatewayItem,
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './gateway/payment-gateway';

/** Status do Mercado Pago → status normalizado do pagamento. */
export function mapProviderStatus(status: string): PaymentStatus {
  switch (status) {
    case 'approved':
      return PaymentStatus.APPROVED;
    case 'rejected':
      return PaymentStatus.REJECTED;
    case 'cancelled':
      return PaymentStatus.CANCELLED;
    case 'refunded':
    case 'charged_back':
      return PaymentStatus.REFUNDED;
    default: // pending, in_process, authorized, in_mediation
      return PaymentStatus.PENDING;
  }
}

export interface CheckoutSession {
  checkoutId: string;
  preferenceId: string;
  initPoint: string;
}

const trimSlash = (url: string) => url.replace(/\/+$/, '');

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly orders: OrdersService,
    private readonly config: ConfigService,
  ) {}

  /** O front decide entre Checkout Pro e WhatsApp antes de criar pedidos. */
  publicConfig(): { mercadoPago: boolean; publicKey: string | null } {
    const enabled = this.gateway.enabled;
    return {
      mercadoPago: enabled,
      publicKey: enabled
        ? (this.config.get<string>('MP_PUBLIC_KEY') ?? null)
        : null,
    };
  }

  /**
   * Abre o Checkout Pro para pedidos pendentes do próprio usuário. Os valores
   * vêm dos pedidos gravados (nunca do cliente).
   */
  async checkout(userId: string, orderIds: string[]): Promise<CheckoutSession> {
    if (!this.gateway.enabled) {
      throw new ServiceUnavailableException(
        'Pagamento online indisponível. Combine com o vendedor pelo WhatsApp.',
      );
    }
    const ids = [...new Set(orderIds)];
    const orders = await this.dataSource.getRepository(Order).find({
      where: { id: In(ids), user: { id: userId } },
      relations: { items: { produto: true }, business: true },
    });
    if (orders.length !== ids.length) {
      throw new NotFoundException('Pedido não encontrado');
    }
    for (const order of orders) {
      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException('Só pedidos pendentes podem ser pagos');
      }
      if (order.paymentMethod !== PaymentMethod.MERCADO_PAGO) {
        throw new ConflictException(
          'Este pedido foi combinado com o vendedor, não pelo Mercado Pago',
        );
      }
    }
    const payer = await this.dataSource.getRepository(User).findOneOrFail({
      where: { id: userId },
      select: { id: true, email: true },
    });

    const checkoutId = randomUUID();
    const site = trimSlash(this.config.getOrThrow<string>('SITE_HOST'));
    const api = this.config.get<string>('API_PUBLIC_URL');
    const back = (result: string) =>
      `${site}/checkout/${result}?checkout=${checkoutId}`;

    const preference = await this.gateway.createPreference({
      externalReference: checkoutId,
      payerEmail: payer.email,
      items: orders.flatMap((order) => this.itemsOf(order)),
      backUrls: {
        success: back('sucesso'),
        failure: back('falha'),
        pending: back('pendente'),
      },
      notificationUrl: api
        ? `${trimSlash(api)}/api/payments/webhook`
        : undefined,
    });

    await this.dataSource.getRepository(Payment).save(
      orders.map((order) => ({
        order,
        checkoutId,
        preferenceId: preference.id,
        amount: Number(order.totalAmount),
        status: PaymentStatus.PENDING,
      })),
    );

    return {
      checkoutId,
      preferenceId: preference.id,
      initPoint: preference.initPoint,
    };
  }

  private itemsOf(order: Order): GatewayItem[] {
    const items: GatewayItem[] = order.items.map((item) => ({
      id: item.produto.id,
      title: `${item.produto.name ?? 'Produto'} — ${order.business.name}`,
      quantity: item.quantidade,
      unitPrice: Number(item.precoUnitario),
    }));
    if (Number(order.freight) > 0) {
      items.push({
        id: `freight-${order.id}`,
        title: `Frete — ${order.business.name}`,
        quantity: 1,
        unitPrice: Number(order.freight),
      });
    }
    return items;
  }

  /** Situação de um checkout para a página de retorno (só do próprio comprador). */
  async status(userId: string, checkoutId: string) {
    const payments = await this.dataSource.getRepository(Payment).find({
      where: { checkoutId, order: { user: { id: userId } } },
      relations: { order: true },
    });
    if (payments.length === 0) {
      throw new NotFoundException('Pagamento não encontrado');
    }
    return {
      checkoutId,
      status: payments[0].status,
      orders: payments.map((p) => ({
        orderId: p.order.id,
        status: p.order.status,
        amount: p.amount,
      })),
    };
  }

  /**
   * Notificação do Mercado Pago (já com assinatura conferida). A fonte da
   * verdade é a consulta ao provedor, nunca o corpo do webhook. Idempotente.
   */
  async handleNotification(providerPaymentId: string): Promise<void> {
    const remote = await this.gateway.getPayment(providerPaymentId);
    if (!remote.externalReference) return;

    const refundedBusinesses: string[] = [];
    await this.dataSource.transaction(async (manager) => {
      const payments = await manager.find(Payment, {
        where: { checkoutId: remote.externalReference! },
        relations: { order: { business: true } },
        lock: { mode: 'pessimistic_write', tables: ['tb_payments'] },
      });
      if (payments.length === 0) {
        this.logger.warn(`Webhook de checkout desconhecido: ${remote.id}`);
        return;
      }

      const status = mapProviderStatus(remote.status);
      const expected = payments.reduce((acc, p) => acc + Number(p.amount), 0);
      if (
        status === PaymentStatus.APPROVED &&
        Math.abs(expected - remote.amount) > 0.01
      ) {
        this.logger.error(
          `Valor divergente no checkout ${remote.externalReference}: esperado ${expected}, pago ${remote.amount}`,
        );
        return;
      }

      await manager.update(
        Payment,
        { checkoutId: remote.externalReference! },
        { status, providerStatus: remote.status, providerPaymentId: remote.id },
      );

      for (const { order } of payments) {
        if (status === PaymentStatus.APPROVED) {
          if (order.status === OrderStatus.PENDING) {
            await manager.update(Order, order.id, { status: OrderStatus.PAID });
          }
        } else if (status === PaymentStatus.REFUNDED) {
          await this.orders.cancel(manager, order.id);
          refundedBusinesses.push(order.business.id);
        }
      }
    });
    if (refundedBusinesses.length > 0) {
      await this.orders.stockChanged(refundedBusinesses);
    }
  }
}
