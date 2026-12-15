import { ConflictException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '../orders/entities/order.entity';
import { ProductReviewsService } from './product-reviews.service';

describe('ProductReviewsService', () => {
  function make(item: object | null) {
    const reviews = {
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'r1', ...x })),
      findOne: jest.fn().mockResolvedValue({ id: 'r1', product: { id: 'p1' } }),
      findAndCount: jest.fn(),
      delete: jest.fn(),
      merge: jest.fn((a: object, b: object) => ({ ...a, ...b })),
      manager: { query: jest.fn() },
    };
    const orderItems = { findOne: jest.fn().mockResolvedValue(item) };
    const invalidator = { productsById: jest.fn() };
    const service = new ProductReviewsService(
      reviews as never,
      orderItems as never,
      invalidator as never,
    );
    return { service, reviews, invalidator };
  }

  const item = (status: OrderStatus, review: object | null = null) => ({
    id: 'i1',
    order: { status },
    review,
    produto: { id: 'p1' },
  });

  it('avalia item de pedido entregue e invalida o cache do produto', async () => {
    const { service, reviews, invalidator } = make(item(OrderStatus.DELIVERED));
    await service.create({ idOrderItem: 'i1', rate: 5, description: 'Ótimo' });
    expect(reviews.save).toHaveBeenCalledWith(
      expect.objectContaining({ rate: 5, product: { id: 'p1' } }),
    );
    expect(invalidator.productsById).toHaveBeenCalledWith(['p1']);
  });

  it.each([OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.SHIPPED])(
    'pedido %s ainda não pode ser avaliado',
    async (status) => {
      const { service, reviews } = make(item(status));
      await expect(
        service.create({ idOrderItem: 'i1', rate: 5, description: 'x' }),
      ).rejects.toThrow(ConflictException);
      expect(reviews.save).not.toHaveBeenCalled();
    },
  );

  it('um item só é avaliado uma vez; item inexistente é 404', async () => {
    await expect(
      make(item(OrderStatus.DELIVERED, { id: 'r0' })).service.create({
        idOrderItem: 'i1',
        rate: 4,
        description: 'x',
      }),
    ).rejects.toThrow('já foi avaliado');
    await expect(
      make(null).service.create({
        idOrderItem: 'i1',
        rate: 4,
        description: 'x',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('lista pública mostra só o primeiro nome e a média arredondada', async () => {
    const { service, reviews } = make(null);
    reviews.findAndCount.mockResolvedValue([
      [
        {
          id: 'r1',
          rate: 4,
          description: 'Bom',
          data: new Date('2026-12-01'),
          orderItem: {
            order: { user: { name: 'Maria da Silva', email: 'm@x' } },
          },
        },
        {
          id: 'r2',
          rate: 5,
          description: 'x',
          data: new Date(),
          orderItem: null,
        },
      ],
      2,
    ]);
    reviews.manager.query.mockResolvedValue([{ average: '4.4567' }]);

    const res = await service.listByProduct({
      productId: 'p1',
      page: 1,
      limit: 20,
    });
    expect(res.items.map((r) => r.author)).toEqual(['Maria', 'Cliente']);
    expect(JSON.stringify(res)).not.toContain('m@x');
    expect(res.average).toBe(4.5);
    expect(res.total).toBe(2);
  });
});
