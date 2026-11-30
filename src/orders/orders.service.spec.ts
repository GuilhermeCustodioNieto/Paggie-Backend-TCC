import { OrdersService } from './orders.service';

describe('OrdersService.countSalesBySeller', () => {
  function setup(rows: { sellerId: string; salesCount: string }[]) {
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue(rows),
    };
    const ordersRepo = { createQueryBuilder: jest.fn(() => qb) };
    const unused = {} as never;
    const service = new OrdersService(
      ordersRepo as never,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
    );
    return { service, qb };
  }

  it('agrupa pelo vendedor do negócio do pedido', async () => {
    const { service, qb } = setup([]);

    await service.countSalesBySeller();

    expect(qb.innerJoin).toHaveBeenNthCalledWith(
      1,
      'order.business',
      'business',
    );
    expect(qb.innerJoin).toHaveBeenNthCalledWith(
      2,
      'business.seller',
      'seller',
    );
    expect(qb.groupBy).toHaveBeenCalledWith('seller.id');
  });

  it('converte a contagem (string no driver pg) para número', async () => {
    const { service } = setup([{ sellerId: 's1', salesCount: '3' }]);

    await expect(service.countSalesBySeller()).resolves.toEqual([
      { sellerId: 's1', salesCount: 3 },
    ]);
  });
});
