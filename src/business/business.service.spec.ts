import { ForbiddenException } from '@nestjs/common';
import { BusinessService } from './business.service';

describe('BusinessService.sellerIdOfUser', () => {
  function make(seller: unknown) {
    const sellerRepository = { findOne: jest.fn().mockResolvedValue(seller) };
    const unused = {} as never;
    const service = new BusinessService(
      unused,
      unused,
      sellerRepository as never,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
    );
    return { service, sellerRepository };
  }

  it('devolve o vendedor do usuário', async () => {
    const { service, sellerRepository } = make({ id: 's1' });
    await expect(service.sellerIdOfUser('u1')).resolves.toBe('s1');
    expect(sellerRepository.findOne).toHaveBeenCalledWith({
      where: { user: { id: 'u1' } },
    });
  });

  it('403 se o usuário não é vendedor', async () => {
    const { service } = make(null);
    await expect(service.sellerIdOfUser('u1')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
