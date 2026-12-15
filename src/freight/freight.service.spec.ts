import { NotFoundException } from '@nestjs/common';
import { FreightService } from './freight.service';
import { quoteFreight } from './freight-calculator';

describe('FreightService', () => {
  const products = [
    { id: 'p1', height: 10, width: 20, weight: 1 },
    { id: 'p2', height: null, width: null, weight: 0.5 },
  ];
  const make = () => {
    const repo = { find: jest.fn().mockResolvedValue(products) };
    return { service: new FreightService(repo as never), repo };
  };

  it('busca só as medidas e cota com as quantidades na ordem dos IDs', async () => {
    const { service, repo } = make();
    const res = await service.calculate({
      cep: '01001-000',
      productIds: ['p2', 'p1'],
      quantities: [3],
    } as never);

    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { id: true, height: true, width: true, weight: true },
      }),
    );
    const expected = quoteFreight('01001-000', [
      { product: products[1] as never, quantity: 3 },
      { product: products[0] as never, quantity: 1 },
    ]);
    expect(res).toMatchObject({ ...expected, currency: 'BRL' });
    expect(res.items).toEqual([
      { id: 'p2', quantity: 3, height: null, width: null, weight: 0.5 },
      { id: 'p1', quantity: 1, height: 10, width: 20, weight: 1 },
    ]);
  });

  it('produto inexistente é 404', async () => {
    const { service } = make();
    await expect(
      service.calculate({ cep: '01001-000', productIds: ['nope'] } as never),
    ).rejects.toThrow(NotFoundException);
  });
});
