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

describe('OrdersService — regras de segurança', () => {
  const buyer = { id: 'u1', name: 'Ana', email: 'a@b.c', password: 'hash' };

  function make() {
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getMany: jest
        .fn()
        .mockResolvedValue([{ id: 'o1', user: { ...buyer, phone: '1' } }]),
    };
    const ordersRepo = {
      createQueryBuilder: jest.fn(() => qb),
      create: jest.fn((o: object) => o),
      save: jest.fn((o: object) => Promise.resolve({ id: 'o1', ...o })),
    };
    const usersRepo = { findOne: jest.fn().mockResolvedValue(buyer) };
    const cartRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: 'c1',
        freight: 0,
        items: [
          { unitPrice: 10, quantity: 2, product: { business: { id: 'b1' } } },
        ],
      }),
    };
    const cartItemRepo = { delete: jest.fn() };
    const orderItemRepo = { create: jest.fn((i: object) => i) };
    const addressRepository = { findOne: jest.fn().mockResolvedValue({}) };
    const service = new OrdersService(
      ordersRepo as never,
      usersRepo as never,
      cartRepo as never,
      cartItemRepo as never,
      orderItemRepo as never,
      addressRepository as never,
      {} as never,
    );
    return { service, qb, ordersRepo, addressRepository };
  }

  it('cria sempre PENDING, com endereço do próprio comprador e sem senha no retorno', async () => {
    const { service, ordersRepo, addressRepository } = make();
    const order = await service.create({
      userId: 'u1',
      addressId: 'a1',
      paymentMethod: 'PIX' as never,
    });

    expect(ordersRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING', totalAmount: 20 }),
    );
    expect(addressRepository.findOne).toHaveBeenCalledWith({
      where: { id: 'a1', user: { id: 'u1' } },
    });
    expect(order.user).toEqual({ id: 'u1', name: 'Ana', email: 'a@b.c' });
  });

  it('findAll filtra por comprador ou vendedor e reduz o comprador', async () => {
    const { service, qb } = make();
    const [order] = await service.findAll('u9');
    expect(qb.where).toHaveBeenCalledWith(
      'buyer.id = :viewerId OR sellerUser.id = :viewerId',
      { viewerId: 'u9' },
    );
    expect(order.user).toEqual({ id: 'u1', name: 'Ana', email: 'a@b.c' });
  });

  it('findAll sem viewer (ADMIN) não filtra', async () => {
    const { service, qb } = make();
    await service.findAll();
    expect(qb.where).not.toHaveBeenCalled();
  });
});
