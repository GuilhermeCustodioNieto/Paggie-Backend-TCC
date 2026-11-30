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

  async create(dto: CreateOrderDto): Promise<Order> {
    const user = await this.usersRepo.findOne({ where: { id: dto.userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const address = await this.addressRepository.findOne({
      where: { id: dto.addressId },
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
      status: dto.status ?? OrderStatus.PENDING,
      items: orderItems,
      address: address,
      business: business,
    });
    const saved = await this.ordersRepo.save(order);

    // Esvazia carrinho após criar pedido
    await this.cartItemRepo.delete({ cart: { id: cart.id } as any });

    return saved;
  }

  async findAll(): Promise<Order[]> {
    return this.ordersRepo.find({
      order: { createdAt: 'DESC' },
      relations: ['items', 'address', 'business'],
    });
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
      relations: ['items', 'address', 'business'],
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return order;
  }

  async update(id: string, dto: UpdateOrderDto): Promise<Order> {
    const order = await this.findOne(id);

    if (dto.userId) {
      const user = await this.usersRepo.findOne({ where: { id: dto.userId } });
      if (!user) throw new NotFoundException('Usuário não encontrado');
      order.user = user;
    }

    if (dto.paymentMethod !== undefined) {
      order.paymentMethod = dto.paymentMethod;
    }
    if (dto.status !== undefined) {
      order.status = dto.status;
    }

    return this.ordersRepo.save(order);
  }

  async remove(id: string): Promise<void> {
    const order = await this.findOne(id);
    await this.ordersRepo.remove(order);
  }
}
