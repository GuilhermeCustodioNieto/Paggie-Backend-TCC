import { ConflictException, ForbiddenException } from '@nestjs/common';
import { OrderStatus } from '../orders/entities/order.entity';
import { BusinessEvaluationService } from './business-evaluation.service';

describe('BusinessEvaluationService', () => {
  function make({ bought = true, already = false } = {}) {
    const evaluations = {
      exists: jest.fn().mockResolvedValue(already),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'e1', ...x })),
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 'e1', business: { id: 'b1' } }),
      findAndCount: jest.fn(),
      delete: jest.fn(),
      merge: jest.fn((a: object, b: object) => ({ ...a, ...b })),
    };
    const orders = { exists: jest.fn().mockResolvedValue(bought) };
    const invalidator = { siteOfBusiness: jest.fn() };
    const service = new BusinessEvaluationService(
      evaluations as never,
      orders as never,
      invalidator as never,
    );
    return { service, evaluations, orders, invalidator };
  }

  const dto = {
    businessId: 'b1',
    valuerId: 'u1',
    note: 5,
    description: 'Ótimo',
  };

  it('só quem recebeu um pedido da loja avalia', async () => {
    const { service, orders, evaluations } = make({ bought: false });
    await expect(service.create(dto)).rejects.toThrow(ForbiddenException);
    expect(orders.exists).toHaveBeenCalledWith({
      where: {
        user: { id: 'u1' },
        business: { id: 'b1' },
        status: OrderStatus.DELIVERED,
      },
    });
    expect(evaluations.save).not.toHaveBeenCalled();
  });

  it('uma avaliação por cliente (409)', async () => {
    await expect(make({ already: true }).service.create(dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('avaliação nova invalida o site do negócio', async () => {
    const { service, invalidator, evaluations } = make();
    await service.create(dto);
    expect(evaluations.save).toHaveBeenCalledWith(
      expect.objectContaining({ valuer: { id: 'u1' }, business: { id: 'b1' } }),
    );
    expect(invalidator.siteOfBusiness).toHaveBeenCalledWith('b1');
  });

  it('lista pública sem dados do avaliador além do primeiro nome', async () => {
    const { service, evaluations } = make();
    evaluations.findAndCount.mockResolvedValue([
      [
        {
          id: 'e1',
          note: 4,
          description: 'Bom',
          date: new Date(),
          valuer: { name: 'João Pereira', email: 'j@x' },
        },
      ],
      1,
    ]);
    const page = await service.listByBusiness({
      businessId: 'b1',
      page: 1,
      limit: 20,
    });
    expect(page.items[0].author).toBe('João');
    expect(JSON.stringify(page)).not.toContain('j@x');
  });
});
