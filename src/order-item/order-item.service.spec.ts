import { NotFoundException } from '@nestjs/common';
import { OrderItemService } from './order-item.service';

describe('OrderItemService', () => {
  function make(product: object | null, item: object | null = null) {
    const orderItemRepository = {
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve(x)),
      findOne: jest.fn().mockResolvedValue(item),
      remove: jest.fn(),
    };
    const productRepository = { findOne: jest.fn().mockResolvedValue(product) };
    const orderRepository = {
      findOne: jest.fn().mockResolvedValue({ id: 'o1' }),
    };
    const service = new OrderItemService(
      orderItemRepository as never,
      productRepository as never,
      orderRepository as never,
    );
    return { service, orderItemRepository };
  }

  it('preço unitário vem sempre do produto no banco, nunca do cliente', async () => {
    const { service, orderItemRepository } = make({ id: 'p1', price: '19.90' });
    await service.create({
      produtoId: 'p1',
      pedidoId: 'o1',
      quantidade: 2,
      precoUnitario: 0.01,
    } as never);
    expect(orderItemRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ precoUnitario: 19.9, quantidade: 2 }),
    );
  });

  it('atualizar recalcula o preço a partir do produto', async () => {
    const { service, orderItemRepository } = make(
      { id: 'p2', price: '5' },
      { id: 'i1', quantidade: 1, precoUnitario: 99, produto: { price: '7' } },
    );
    await service.update('i1', { produtoId: 'p2', quantidade: 3 } as never);
    expect(orderItemRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ precoUnitario: 5, quantidade: 3 }),
    );
  });

  it('mensagens de 404 em português', async () => {
    await expect(
      make(null).service.create({ produtoId: 'x', pedidoId: 'o1' } as never),
    ).rejects.toThrow(new NotFoundException('Produto não encontrado'));
    await expect(make(null).service.findOne('x')).rejects.toThrow(
      'Item do pedido não encontrado',
    );
  });
});
