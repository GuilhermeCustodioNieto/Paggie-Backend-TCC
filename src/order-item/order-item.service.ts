import { findPage, PaginationQueryDto } from 'src/common/pagination';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateOrderItemDto } from './dto/create-order-item.dto';
import { UpdateOrderItemDto } from './dto/update-order-item.dto';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { Order } from 'src/orders/entities/order.entity';

@Injectable()
export class OrderItemService {
  constructor(
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async create(createOrderItemDto: CreateOrderItemDto) {
    const { produtoId, quantidade } = createOrderItemDto;

    // Sempre buscar o produto no banco e usar o preço atual do produto
    // como o preço unitário da compra; ignorar qualquer preço vindo do cliente.
    const product = await this.productRepository.findOne({
      where: { id: produtoId },
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    const precoUnitario = Number(product.price);

    const order = await this.orderRepository.findOne({
      where: { id: createOrderItemDto.pedidoId },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');

    const item = this.orderItemRepository.create({
      produto: product,
      quantidade,
      precoUnitario,
      order,
    } as Partial<OrderItem>);

    return this.orderItemRepository.save(item);
  }

  findAll(q: PaginationQueryDto) {
    return findPage(this.orderItemRepository, q, { order: { id: 'ASC' } });
  }

  async findOne(id: string) {
    const item = await this.orderItemRepository.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item do pedido não encontrado');
    return item;
  }

  async update(id: string, updateOrderItemDto: UpdateOrderItemDto) {
    const item = await this.findOne(id);
    // UpdateOrderItemDto é Partial de CreateOrderItemDto -> possui produtoId e quantidade opcionais
    const { produtoId, quantidade } = updateOrderItemDto;
    if (produtoId) {
      const product = await this.productRepository.findOne({
        where: { id: produtoId },
      });
      if (!product) throw new NotFoundException('Produto não encontrado');
      item.produto = product;
    }

    // Aplicar atualizações permitidas (produto e quantidade). Não confiar em
    // nenhum preço vindo do cliente — sempre recalcular a partir do produto
    // salvo no banco quando necessário.
    if (typeof quantidade !== 'undefined') {
      item.quantidade = quantidade;
    }

    // Recalcular preço unitário baseado no produto atual
    const currentProduct = item.produto;
    if (!currentProduct) throw new NotFoundException('Produto não encontrado');
    item.precoUnitario = Number(currentProduct.price);

    return this.orderItemRepository.save(item);
  }

  async remove(id: string) {
    const item = await this.findOne(id);
    await this.orderItemRepository.remove(item);
    return { deleted: true };
  }
}
