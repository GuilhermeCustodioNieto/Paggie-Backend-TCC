import { AddressService } from './address.service';

describe('AddressService.update', () => {
  it('ignora `id` do body: grava sempre no endereço da rota', async () => {
    const address = { id: 'mine', city: 'SP' };
    const repo = {
      findOne: jest.fn().mockResolvedValue(address),
      merge: jest.fn((target: object, data: object) =>
        Object.assign(target, data),
      ),
      save: jest.fn((a: object) => Promise.resolve(a)),
    };
    const service = new AddressService(repo as never, {} as never, {} as never);

    const saved = await service.update('mine', {
      id: 'theirs',
      city: 'Rio',
    } as never);

    expect(repo.merge).toHaveBeenCalledWith(address, { city: 'Rio' });
    expect(saved).toEqual({ id: 'mine', city: 'Rio' });
  });
});
