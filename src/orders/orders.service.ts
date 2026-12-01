import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Order, OrderStatus } from './entities/order.entity';
import { User } from '../user/entities/user.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { CartItem } from 'src/cart-items/entities/cart-item.entity';
import { OrderItem } from 'src/order-item/entities/order-item.entity';
import { Address } from 'src/user/entities/address.entity';
import { Business } from 'src/business/entities/business.entity';

/** Só o necessário do comprador: nada de senha, foto ou documentos [S09]. */
export function toOrderBuyer(user: User | undefined) {
  return user ? { id: user.id, name: user.name, email: user.email } : user;
}

function withBuyer(order: Order): Order {
  return { ...order, user: toOrderBuyer(order.user) as User } as Order;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly ordersRepo: Repository<Order>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Cart) private readonly cartRepo: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepo: Repository<CartItem>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  /** `userId` vem do token (ver controller). Status inicial é sempre PENDING [S15]. */
  async create(dto: CreateOrderDto & { userId: string }): Promise<Order> {
    const user = await this.usersRepo.findOne({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const address = await this.addressRepository.findOne({
      where: { id: dto.addressId, user: { id: user.id } },
    });
    if (!address) throw new NotFoundException('Endereço não encontrado');

    // Busca carrinho e itens do usuário
    const cart = await this.cartRepo.findOne({
      where: { user: { id: user.id } },
      // Precisamos do negócio do produto para preencher order.business
      relations: ['items', 'items.product', 'items.product.business'],
    });
    const items = cart?.items ?? [];
    if (!cart || items.length === 0)
      throw new BadRequestException('Carrinho vazio');

    // Calcula total baseado no carrinho (ignora total vindo do cliente)
    const productsTotal = items.reduce(
      (acc, it) => acc + Number(it.unitPrice) * it.quantity,
      0,
    );
    const freight = Number(cart.freight ?? 0);
    const totalAmount = productsTotal + freight;

    // Monta itens do pedido

    const orderItems = items.map((it) =>
      this.orderItemRepo.create({
        produto: it.product,
        quantidade: it.quantity,
        precoUnitario: Number(it.unitPrice),
      }),
    );

    const business = items[0].product.business;

    // Cria pedido com cascade para salvar itens
    const order = this.ordersRepo.create({
      user,
      totalAmount,
      paymentMethod: dto.paymentMethod,
      status: OrderStatus.PENDING,
      items: orderItems,
      address: address,
      business: business,
    });
    const saved = await this.ordersRepo.save(order);
    saved.user = toOrderBuyer(user) as User;

    // Esvazia carrinho após criar pedido
    await this.cartItemRepo.delete({ cart: { id: cart.id } as any });

    return saved;
  }

  /**
   * ADMIN vê todos; os demais veem os pedidos que fizeram e os recebidos
   * pelos seus negócios [S12].
   */
  async findAll(viewerId?: string): Promise<Order[]> {
    const qb = this.ordersRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('items.produto', 'produto')
      .leftJoinAndSelect('order.address', 'address')
      .leftJoinAndSelect('order.business', 'business')
      .leftJoinAndSelect('order.user', 'buyer')
      .orderBy('order.createdAt', 'DESC');
    if (viewerId) {
      qb.leftJoin('business.seller', 'seller')
        .leftJoin('seller.user', 'sellerUser')
        .where('buyer.id = :viewerId OR sellerUser.id = :viewerId', {
          viewerId,
        });
    }
    const orders = await qb.getMany();
    return orders.map((o) => withBuyer(o));
  }

  async countOrders(): Promise<number> {
    return this.ordersRepo.count();
  }

  async countSalesBySeller(): Promise<any> {
    const qb = this.ordersRepo
      .createQueryBuilder('order')
      // O vendedor é o dono do negócio do pedido (o user do pedido é o comprador).
      .innerJoin('order.business', 'business')
      .innerJoin('business.seller', 'seller')
      .select('seller.id', 'sellerId')
      .addSelect('COUNT(order.id)', 'salesCount')
      .groupBy('seller.id');

    const rawUnknown = await qb.getRawMany();
    const raw = rawUnknown as Array<{ sellerId: string; salesCount: string }>;

    return raw.map((r) => {
      return { sellerId: r.sellerId, salesCount: Number(r.salesCount) };
    });
  }

  async findOne(id: string): Promise<Order> {
    const order = await this.ordersRepo.findOne({
      where: { id },
      relations: ['items', 'address', 'business', 'user'],
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return withBuyer(order);
  }

  async update(id: string, dto: UpdateOrderDto): Promise<Order> {
    const order = await this.findOne(id);

    if (dto.paymentMethod !== undefined) {
      order.paymentMethod = dto.paymentMethod;
    }
    if (dto.status !== undefined) {
      order.status = dto.status;
    }

    await this.ordersRepo.update(id, {
      status: order.status,
      paymentMethod: order.paymentMethod,
    });
    return order;
  }

  async remove(id: string): Promise<void> {
    const order = await this.findOne(id);
    await this.ordersRepo.remove(order);
  }
}
