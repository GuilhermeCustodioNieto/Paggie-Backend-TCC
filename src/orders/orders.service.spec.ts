import { ConflictException, ForbiddenException } from '@nestjs/common';
import { OrderStatus, PaymentMethod } from './entities/order.entity';
import { OrdersService } from './orders.service';

function qbMock(result: unknown) {
  return {
    innerJoin: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(result),
    getMany: jest.fn().mockResolvedValue(result),
  };
}

const buyer = { id: 'u1', name: 'Ana', email: 'a@b.c', password: 'hash' };

describe('OrdersService — consultas', () => {
  function setup(result: unknown) {
    const qb = qbMock(result);
    const ordersRepo = { createQueryBuilder: jest.fn(() => qb) };
    const service = new OrdersService(
      ordersRepo as never,
      {} as never,
      { products: jest.fn() } as never,
    );
    return { service, qb };
  }

  it('countSalesBySeller agrupa pelo vendedor do negócio e converte a contagem', async () => {
    const { service, qb } = setup([{ sellerId: 's1', salesCount: '3' }]);

    await expect(service.countSalesBySeller()).resolves.toEqual([
      { sellerId: 's1', salesCount: 3 },
    ]);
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

  it('findAll filtra por comprador ou vendedor e reduz o comprador [S09]', async () => {
    const { service, qb } = setup([
      { id: 'o1', user: { ...buyer, phone: '1' } },
    ]);

    const [order] = await service.findAll('u9');

    expect(qb.where).toHaveBeenCalledWith(
      'buyer.id = :viewerId OR sellerUser.id = :viewerId',
      { viewerId: 'u9' },
    );
    expect(order.user).toEqual({ id: 'u1', name: 'Ana', email: 'a@b.c' });
  });

  it('findAll sem viewer (ADMIN) não filtra', async () => {
    const { service, qb } = setup([]);
    await service.findAll();
    expect(qb.where).not.toHaveBeenCalled();
  });
});

describe('OrdersService.update — transições e estoque', () => {
  function setup(order: Record<string, unknown>) {
    const manager = {
      findOne: jest.fn().mockResolvedValue(order),
      update: jest.fn().mockResolvedValue(undefined),
      increment: jest.fn().mockResolvedValue(undefined),
    };
    const dataSource = {
      transaction: (work: (m: typeof manager) => Promise<unknown>) =>
        work(manager),
    };
    const ordersRepo = {
      findOne: jest.fn().mockResolvedValue({ ...order, user: buyer }),
    };
    const invalidator = { products: jest.fn() };
    const service = new OrdersService(
      ordersRepo as never,
      dataSource as never,
      invalidator as never,
    );
    return { service, manager, invalidator };
  }

  const pending = (paymentMethod = PaymentMethod.TO_ARRANGE) => ({
    id: 'o1',
    status: OrderStatus.PENDING,
    paymentMethod,
    business: { id: 'b1' },
    items: [{ produto: { id: 'p1' }, quantidade: 2 }],
  });

  const seller = {
    sub: 's',
    accessLevel: 'SELLER',
    status: 'ACTIVE',
    typ: 'access',
  } as const;
  const admin = { ...seller, accessLevel: 'ADMIN' } as const;

  it('vendedor confirma pagamento combinado pelo WhatsApp', async () => {
    const { service, manager } = setup(pending());

    await service.update('o1', { status: OrderStatus.PAID }, seller);

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      'o1',
      expect.objectContaining({ status: OrderStatus.PAID }),
    );
  });

  it('pedido do Mercado Pago só vira PAID pelo webhook', async () => {
    const { service } = setup(pending(PaymentMethod.MERCADO_PAGO));

    await expect(
      service.update('o1', { status: OrderStatus.PAID }, seller),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.update('o1', { status: OrderStatus.PAID }, admin),
    ).resolves.toBeDefined();
  });

  it('recusa transição inválida (PENDING → SHIPPED)', async () => {
    const { service } = setup(pending());

    await expect(
      service.update('o1', { status: OrderStatus.SHIPPED }, seller),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cancelar devolve o estoque e invalida o cache dos produtos', async () => {
    const { service, manager, invalidator } = setup(pending());

    await service.update('o1', { status: OrderStatus.CANCELLED }, seller);

    expect(invalidator.products).toHaveBeenCalledWith(['b1']);
    expect(manager.increment).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'p1' },
      'quantity',
      2,
    );
  });

  it('forma de pagamento só muda com o pedido pendente', async () => {
    const { service } = setup({ ...pending(), status: OrderStatus.PAID });

    await expect(
      service.update(
        'o1',
        { paymentMethod: PaymentMethod.MERCADO_PAGO },
        seller,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
