import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { ContentInvalidator } from '../cache/content-invalidator';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { ShipOrderDto } from './dto/ship-order.dto';
import { ListOrdersQueryDto } from './dto/list-orders.dto';
import { Paginated, paginated, skipOf } from '../common/pagination';
import { Order, OrderStatus, PaymentMethod } from './entities/order.entity';
import { User } from '../user/entities/user.entity';
import { Cart } from '../cart/entities/cart.entity';
import { CartItem } from '../cart-items/entities/cart-item.entity';
import { OrderItem } from '../order-item/entities/order-item.entity';
import { Address } from '../user/entities/address.entity';
import { Product } from '../products/entities/product.entity';
import { Business } from '../business/entities/business.entity';
import { isAdmin, type AuthUser } from '../config/security/auth-user';
import {
  assertTransition,
  buildWhatsAppUrl,
  CheckoutLine,
  planCheckout,
} from './checkout-rules';

/** Só o necessário do comprador: nada de senha, foto ou documentos [S09]. */
export function toOrderBuyer(user: User | undefined) {
  return user ? { id: user.id, name: user.name, email: user.email } : user;
}

function withBuyer(order: Order): Order {
  return { ...order, user: toOrderBuyer(order.user) as User } as Order;
}

export interface CheckoutContact {
  orderId: string;
  businessId: string;
  businessName: string;
  /** Link do WhatsApp do vendedor (pedidos "a combinar"); null sem telefone. */
  whatsappUrl: string | null;
}

export interface CheckoutResult {
  orders: Order[];
  contacts: CheckoutContact[];
}

const SOLD_STATUSES = [
  OrderStatus.PAID,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly ordersRepo: Repository<Order>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly invalidator: ContentInvalidator,
  ) {}

  /** Estoque mudou: produtos em cache dos negócios voltam a vir do banco. */
  stockChanged(businessIds: string[]): Promise<void> {
    return this.invalidator.products(businessIds);
  }

  /**
   * Fecha o carrinho do usuário (`userId` vem do token): um pedido PENDING por
   * negócio, preço e frete calculados aqui, estoque conferido e baixado na
   * mesma transação, com os produtos travados (FOR UPDATE) [B05, B06, S15].
   */
  async create(
    dto: CreateOrderDto & { userId: string },
  ): Promise<CheckoutResult> {
    const created = await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, { where: { id: dto.userId } });
      if (!user) throw new NotFoundException('Usuário não encontrado');

      const address = await manager.findOne(Address, {
        where: { id: dto.addressId, user: { id: user.id } },
      });
      if (!address) throw new NotFoundException('Endereço não encontrado');
      const cep = address.zipCode.replace(/\D/g, '');

      const cart = await manager.findOne(Cart, {
        where: { user: { id: user.id } },
        relations: ['items'],
      });
      const cartItems = cart?.items ?? [];
      if (!cart || cartItems.length === 0) {
        throw new BadRequestException('Carrinho vazio');
      }

      const products = await this.lockProducts(
        manager,
        cartItems.map((item) => item.product.id),
      );
      const lines: CheckoutLine[] = cartItems.map((item) => {
        const product = products.get(item.product.id);
        if (!product) {
          throw new ConflictException('Um produto do carrinho não existe mais');
        }
        return { quantity: item.quantity, product };
      });

      const orders: Order[] = [];
      for (const plan of planCheckout(lines, cep)) {
        const order = manager.create(Order, {
          user,
          address,
          business: { id: plan.businessId } as Business,
          status: OrderStatus.PENDING,
          paymentMethod: dto.paymentMethod,
          freight: plan.freight,
          totalAmount: plan.totalAmount,
          items: plan.lines.map((l) =>
            manager.create(OrderItem, {
              produto: l.product as Product,
              quantidade: l.quantity,
              precoUnitario: Number(l.product.price),
            }),
          ),
        });
        orders.push(await manager.save(order));
      }

      for (const line of lines) {
        await manager.decrement(
          Product,
          { id: line.product.id },
          'quantity',
          line.quantity,
        );
      }
      await manager.delete(CartItem, { cart: { id: cart.id } });

      return orders;
    });

    await this.stockChanged(created.map((o) => o.business.id));
    const orders = await Promise.all(created.map((o) => this.findOne(o.id)));
    return {
      orders,
      contacts: await this.contactsFor(orders, dto.paymentMethod),
    };
  }

  /** Produtos do carrinho travados até o fim da transação, com o negócio. */
  private async lockProducts(manager: EntityManager, ids: string[]) {
    const locked = await manager
      .getRepository(Product)
      .createQueryBuilder('product')
      .innerJoinAndSelect('product.business', 'business')
      .where({ id: In(ids) })
      .setLock('pessimistic_write', undefined, ['product'])
      .getMany();
    return new Map(locked.map((p) => [p.id, p as CheckoutLine['product']]));
  }

  private async contactsFor(
    orders: Order[],
    paymentMethod: PaymentMethod,
  ): Promise<CheckoutContact[]> {
    if (orders.length === 0) return [];
    const businesses = await this.dataSource.getRepository(Business).find({
      where: { id: In(orders.map((o) => o.business.id)) },
      relations: { seller: { user: true } },
      select: {
        id: true,
        name: true,
        seller: { id: true, user: { id: true, phone: true } },
      },
    });
    const byId = new Map(businesses.map((b) => [b.id, b]));

    return orders.map((order) => {
      const business = byId.get(order.business.id);
      return {
        orderId: order.id,
        businessId: order.business.id,
        businessName: business?.name ?? order.business.name,
        whatsappUrl:
          paymentMethod === PaymentMethod.TO_ARRANGE
            ? buildWhatsAppUrl(business?.seller?.user?.phone, {
                id: order.id,
                freight: Number(order.freight),
                totalAmount: Number(order.totalAmount),
                items: order.items.map((i) => ({
                  name: i.produto?.name ?? 'Produto',
                  quantity: i.quantidade,
                  unitPrice: Number(i.precoUnitario),
                })),
              })
            : null,
      };
    });
  }

  /**
   * ADMIN vê todos; os demais veem os pedidos que fizeram e os recebidos
   * pelos seus negócios [S12].
   */
  async findAll(
    viewerId: string | undefined,
    query: ListOrdersQueryDto,
  ): Promise<Paginated<Order>> {
    const qb = this.ordersRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('items.produto', 'produto')
      .leftJoinAndSelect('order.address', 'address')
      .leftJoinAndSelect('order.business', 'business')
      .leftJoinAndSelect('order.user', 'buyer')
      .orderBy('order.createdAt', 'DESC');
    if (viewerId) {
      const where =
        query.scope === 'sales'
          ? 'sellerUser.id = :viewerId'
          : query.scope === 'purchases'
            ? 'buyer.id = :viewerId'
            : '(buyer.id = :viewerId OR sellerUser.id = :viewerId)';
      qb.leftJoin('business.seller', 'seller')
        .leftJoin('seller.user', 'sellerUser')
        .where(where, { viewerId });
    }
    if (query.status) {
      qb.andWhere('order.status = :status', { status: query.status });
    }
    // Com joins 1:N o TypeORM pagina pelos ids distintos (skip/take, não offset/limit).
    const [orders, total] = await qb
      .skip(skipOf(query))
      .take(query.limit)
      .getManyAndCount();
    return paginated(
      orders.map((o) => withBuyer(o)),
      total,
      query,
    );
  }

  /** Pedidos feitos pelo usuário (histórico de compras), paginados. */
  async findPurchases(
    userId: string,
    query: ListOrdersQueryDto,
  ): Promise<Paginated<Order>> {
    const [orders, total] = await this.ordersRepo.findAndCount({
      where: {
        user: { id: userId },
        ...(query.status ? { status: query.status } : {}),
      },
      // Imagens e avaliação do item: a tela de compras mostra a foto e só
      // oferece "Avaliar" para item entregue ainda não avaliado.
      relations: {
        items: { produto: { images: true }, review: true },
        business: true,
        address: true,
      },
      select: {
        business: { id: true, name: true },
      },
      order: { createdAt: 'DESC' },
      skip: skipOf(query),
      take: query.limit,
    });
    return paginated(orders, total, query);
  }

  /**
   * Resumo do painel do admin, agregado no banco (a tabela de pedidos é
   * paginada e não serve para somar). Venda = pedido pago (PAID, SHIPPED,
   * DELIVERED).
   */
  async salesSummary(): Promise<{
    salesCount: number;
    totalTransacted: number;
    ordersCount: number;
  }> {
    const row = await this.ordersRepo
      .createQueryBuilder('order')
      .select('COUNT(*)', 'ordersCount')
      .addSelect(
        'COUNT(*) FILTER (WHERE order.status IN (:...paid))',
        'salesCount',
      )
      .addSelect(
        'COALESCE(SUM(order.totalAmount) FILTER (WHERE order.status IN (:...paid)), 0)',
        'totalTransacted',
      )
      .setParameter('paid', SOLD_STATUSES)
      .getRawOne<{
        ordersCount: string;
        salesCount: string;
        totalTransacted: string;
      }>();
    return {
      salesCount: Number(row?.salesCount ?? 0),
      totalTransacted: Number(row?.totalTransacted ?? 0),
      ordersCount: Number(row?.ordersCount ?? 0),
    };
  }

  async countOrders(): Promise<number> {
    return this.ordersRepo.count();
  }

  async countSalesBySeller(): Promise<
    { sellerId: string; salesCount: number }[]
  > {
    const raw = await this.ordersRepo
      .createQueryBuilder('order')
      // O vendedor é o dono do negócio do pedido (o user do pedido é o comprador).
      .innerJoin('order.business', 'business')
      .innerJoin('business.seller', 'seller')
      .select('seller.id', 'sellerId')
      .addSelect('COUNT(order.id)', 'salesCount')
      .groupBy('seller.id')
      .getRawMany<{ sellerId: string; salesCount: string }>();

    return raw.map((r) => ({
      sellerId: r.sellerId,
      salesCount: Number(r.salesCount),
    }));
  }

  async findOne(id: string): Promise<Order> {
    const order = await this.ordersRepo.findOne({
      where: { id },
      relations: ['items', 'address', 'business', 'user'],
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return withBuyer(order);
  }

  /**
   * Muda status/forma de pagamento respeitando as transições válidas.
   * Pedido pago pelo Mercado Pago só vira PAID pelo webhook (ou ADMIN).
   * Cancelar devolve o estoque.
   */
  async update(
    id: string,
    dto: UpdateOrderDto,
    actor?: AuthUser,
  ): Promise<Order> {
    let restocked = false;
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        relations: { items: true },
        lock: { mode: 'pessimistic_write', tables: ['tb_orders'] },
      });
      if (!order) throw new NotFoundException('Pedido não encontrado');

      if (dto.paymentMethod !== undefined) {
        if (order.status !== OrderStatus.PENDING) {
          throw new ConflictException(
            'A forma de pagamento só muda com o pedido pendente',
          );
        }
        order.paymentMethod = dto.paymentMethod;
      }

      if (dto.status !== undefined && dto.status !== order.status) {
        // Envio exige rastreio (POST /orders/:id/ship) e a entrega é
        // confirmada pelo comprador (POST /orders/:id/confirm-delivery) [B09].
        if (dto.status === OrderStatus.SHIPPED) {
          throw new ConflictException(
            'Para enviar, informe o código de rastreio (POST /orders/:id/ship)',
          );
        }
        if (
          dto.status === OrderStatus.DELIVERED &&
          !(actor && isAdmin(actor))
        ) {
          throw new ForbiddenException('A entrega é confirmada pelo comprador');
        }
        assertTransition(order.status, dto.status);
        if (
          dto.status === OrderStatus.PAID &&
          order.paymentMethod === PaymentMethod.MERCADO_PAGO &&
          actor &&
          !isAdmin(actor)
        ) {
          throw new ForbiddenException(
            'Pagamento pelo Mercado Pago é confirmado automaticamente',
          );
        }
        if (dto.status === OrderStatus.CANCELLED) {
          await this.restock(manager, order);
          restocked = true;
        }
        order.status = dto.status;
      }

      await manager.update(Order, id, {
        status: order.status,
        paymentMethod: order.paymentMethod,
      });
    });
    const updated = await this.findOne(id);
    if (restocked) await this.stockChanged([updated.business.id]);
    return updated;
  }

  /** Vendedor envia: só pedido pago, com código de rastreio [B09]. */
  async ship(id: string, dto: ShipOrderDto): Promise<Order> {
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Pedido não encontrado');
      // Reenviar com o pedido já enviado só corrige o rastreio.
      if (order.status !== OrderStatus.SHIPPED) {
        assertTransition(order.status, OrderStatus.SHIPPED);
      }
      await manager.update(Order, id, {
        status: OrderStatus.SHIPPED,
        trackingCode: dto.trackingCode.trim(),
        carrier: dto.carrier?.trim() ?? null,
        shippedAt: order.shippedAt ?? new Date(),
      });
    });
    return this.findOne(id);
  }

  /** Comprador confirma o recebimento; libera o valor ao vendedor [B09]. */
  async confirmDelivery(id: string): Promise<Order> {
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException('Pedido não encontrado');
      assertTransition(order.status, OrderStatus.DELIVERED);
      await manager.update(Order, id, {
        status: OrderStatus.DELIVERED,
        deliveredAt: new Date(),
      });
    });
    return this.findOne(id);
  }

  /** Comprador desiste de um pedido ainda pendente (estoque volta). */
  async cancelByBuyer(id: string): Promise<Order> {
    let businessId: string | undefined;
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        relations: { items: true, business: true },
        lock: { mode: 'pessimistic_write', tables: ['tb_orders'] },
      });
      if (!order) throw new NotFoundException('Pedido não encontrado');
      if (order.status !== OrderStatus.PENDING) {
        throw new ConflictException(
          'Só pedidos pendentes podem ser cancelados pelo comprador; fale com a loja',
        );
      }
      await this.restock(manager, order);
      await manager.update(Order, id, { status: OrderStatus.CANCELLED });
      businessId = order.business.id;
    });
    if (businessId) await this.stockChanged([businessId]);
    return this.findOne(id);
  }

  /** Cancela o pedido devolvendo o estoque (usado também pelos pagamentos). */
  async cancel(manager: EntityManager, orderId: string): Promise<void> {
    const order = await manager.findOne(Order, {
      where: { id: orderId },
      relations: { items: true },
    });
    if (!order || order.status === OrderStatus.CANCELLED) return;
    assertTransition(order.status, OrderStatus.CANCELLED);
    await this.restock(manager, order);
    await manager.update(Order, orderId, { status: OrderStatus.CANCELLED });
  }

  private async restock(manager: EntityManager, order: Order): Promise<void> {
    for (const item of order.items) {
      await manager.increment(
        Product,
        { id: item.produto.id },
        'quantity',
        item.quantidade,
      );
    }
  }

  async remove(id: string): Promise<void> {
    const order = await this.ordersRepo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    await this.ordersRepo.remove(order);
  }
}
