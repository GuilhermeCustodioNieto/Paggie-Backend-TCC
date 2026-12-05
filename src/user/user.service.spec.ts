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
