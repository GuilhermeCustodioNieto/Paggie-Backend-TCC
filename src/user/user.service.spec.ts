import { ForbiddenException } from '@nestjs/common';
import { UserService } from './user.service';

describe('UserService.update', () => {
  function make() {
    const user = { id: 'u1', addresses: [{ id: 'a1' }] };
    const userRepository = {
      findOne: jest.fn().mockResolvedValue(user),
      merge: jest.fn(),
      save: jest.fn(),
    };
    const unused = {} as never;
    const service = new UserService(
      userRepository as never,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
    );
    return { service, userRepository };
  }

  it('recusa endereço aninhado de outro usuário', async () => {
    const { service, userRepository } = make();
    await expect(
      service.update('u1', { addresses: [{ id: 'a2', city: 'X' }] } as never),
    ).rejects.toThrow(ForbiddenException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('aceita endereços próprios ou novos', async () => {
    const { service, userRepository } = make();
    await service.update('u1', {
      addresses: [{ id: 'a1', city: 'X' }, { city: 'Novo' }],
    } as never);
    expect(userRepository.save).toHaveBeenCalled();
  });
});

describe('UserService.filterUserByName/Email', () => {
  function make() {
    const qb = {
      where: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'u1', name: 'Ana', profilePicture: Buffer.from('x') },
        ]),
    };
    const userRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
    const unused = {} as never;
    const service = new UserService(
      userRepository as never,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
      unused,
    );
    return { service, qb };
  }

  it('curingas do LIKE são literais, resultado limitado e sem blob da foto', async () => {
    const { service, qb } = make();
    const res = await service.filterUserByEmail('a_b%');
    expect(qb.where).toHaveBeenCalledWith('user.email ILIKE :email', {
      email: '%a\\_b\\%%',
    });
    expect(qb.take).toHaveBeenCalledWith(100);
    expect(res[0]).not.toHaveProperty('profilePicture');

    await service.filterUserByName('50%');
    expect(qb.where).toHaveBeenLastCalledWith('user.name ILIKE :name', {
      name: '%50\\%%',
    });
  });
});
