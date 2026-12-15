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

describe('UserService.signUp / uploadImage / status', () => {
  function make(existing: object | null = null) {
    const userRepository = {
      findOne: jest.fn().mockResolvedValue(existing),
      findOneBy: jest.fn().mockResolvedValue(existing),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'u1', ...x })),
      update: jest.fn(),
    };
    const cartRepository = {
      create: jest.fn((x: object) => x),
      save: jest.fn(),
    };
    const accessLevelRepository = {
      findOne: jest.fn().mockResolvedValue({ id: 'l', name: 'COMMON' }),
    };
    const passwords = { hash: jest.fn().mockResolvedValue('salt.hash') };
    const emailVerification = { consume: jest.fn() };
    const images = { replace: jest.fn().mockResolvedValue('avatar/new.png') };
    const unused = {} as never;
    const service = new UserService(
      userRepository as never,
      unused,
      cartRepository as never,
      accessLevelRepository as never,
      unused,
      passwords as never,
      emailVerification as never,
      unused,
      images as never,
    );
    return {
      service,
      userRepository,
      cartRepository,
      emailVerification,
      images,
    };
  }

  const dto = { name: 'Ana', email: 'ana@x.test', password: 'Forte123!' };

  it('cadastro: consome o código do e-mail, grava hash, nível COMMON e carrinho', async () => {
    const { service, userRepository, cartRepository, emailVerification } =
      make();
    expect(await service.signUp(dto as never)).toEqual({ success: true });
    expect(emailVerification.consume).toHaveBeenCalledWith('ana@x.test');
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        password: 'salt.hash',
        accessLevel: { id: 'l', name: 'COMMON' },
      }),
    );
    expect(cartRepository.save).toHaveBeenCalled();
  });

  it('cadastro com e-mail existente não consome o código', async () => {
    const { service, emailVerification } = make({ id: 'u0' });
    await expect(service.signUp(dto as never)).rejects.toThrow(
      'Usuário já existente',
    );
    expect(emailVerification.consume).not.toHaveBeenCalled();
  });

  it('e-mail não confirmado impede o cadastro', async () => {
    const { service, emailVerification, userRepository } = make();
    emailVerification.consume.mockRejectedValue(new Error('Código inválido'));
    await expect(service.signUp(dto as never)).rejects.toThrow(
      'Código inválido',
    );
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('foto: substitui a anterior no storage; sem arquivo é 400', async () => {
    const { service, images, userRepository } = make({
      id: 'u1',
      profilePictureKey: 'avatar/old.png',
    });
    await service.uploadImage('u1', { buffer: Buffer.from('x') } as never);
    expect(images.replace).toHaveBeenCalledWith(
      'avatar',
      expect.any(Buffer),
      'avatar/old.png',
    );
    expect(userRepository.update).toHaveBeenCalledWith('u1', {
      profilePictureKey: 'avatar/new.png',
    });
    await expect(service.uploadImage('u1', undefined as never)).rejects.toThrow(
      'Imagem é obrigatória',
    );
  });

  it('confirmação de senha diferente é 400', () => {
    const { service } = make();
    expect(() =>
      service.assertPasswordConfirmation({
        password: 'a',
        newPassword: 'Nova123!',
        confirmNewPassword: 'Outra123!',
      } as never),
    ).toThrow('não coincidem');
  });
});
