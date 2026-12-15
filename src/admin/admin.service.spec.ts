import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Status } from 'src/user/entities/status';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  function make(
    env: Record<string, string> = {},
    opts: { admins?: number; existingUser?: object | null } = {},
  ) {
    const adminRepository = {
      count: jest.fn().mockResolvedValue(opts.admins ?? 0),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'a1', ...x })),
      delete: jest.fn().mockResolvedValue({ affected: 0 }),
      findOneBy: jest.fn().mockResolvedValue(null),
      preload: jest.fn().mockResolvedValue(undefined),
    };
    const auth = {
      login: jest.fn().mockResolvedValue({
        user: { id: 'a1' },
        accessToken: 'a',
        refreshToken: 'r',
      }),
      changePassword: jest.fn().mockResolvedValue({ success: true }),
    };
    const passwords = { hash: jest.fn().mockResolvedValue('salt.hash') };
    const config = { get: (k: string) => env[k] };
    const accessLevels = {
      findOne: jest.fn().mockResolvedValue({ id: 'lvl', name: 'ADMIN' }),
    };
    const users = {
      findOne: jest.fn().mockResolvedValue(opts.existingUser ?? null),
      count: jest.fn().mockResolvedValue(10),
    };
    const counter = () => ({ count: jest.fn().mockResolvedValue(2) });
    const cache = {
      getOrSet: jest.fn(
        (_g: string, _k: unknown[], _ttl: number, load: () => unknown) =>
          load(),
      ),
    };
    const email = { sendForgotPassword: jest.fn() };
    const service = new AdminService(
      adminRepository as never,
      email as never,
      auth as never,
      passwords as never,
      config as never,
      accessLevels as never,
      users as never,
      counter() as never,
      counter() as never,
      counter() as never,
      cache as never,
    );
    return { service, adminRepository, auth, passwords, email };
  }

  describe('primeiro admin no boot [S03]', () => {
    const env = {
      ADMIN_EMAIL: 'root@paggie.test',
      ADMIN_PASSWORD: 'Forte123!',
    };

    it('cria a partir do ambiente quando não há nenhum admin', async () => {
      const { service, adminRepository, passwords } = make(env);
      await service.onApplicationBootstrap();
      expect(passwords.hash).toHaveBeenCalledWith('Forte123!');
      expect(adminRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'root@paggie.test',
          name: 'Administrador',
          password: 'salt.hash',
          status: Status.ACTIVE,
        }),
      );
    });

    it('não cria se já existe admin ou se faltam as variáveis', async () => {
      const existing = make(env, { admins: 1 });
      await existing.service.onApplicationBootstrap();
      expect(existing.adminRepository.save).not.toHaveBeenCalled();

      const noEnv = make();
      await noEnv.service.onApplicationBootstrap();
      expect(noEnv.adminRepository.count).not.toHaveBeenCalled();
    });
  });

  it('create nunca devolve a senha e recusa e-mail já usado', async () => {
    const { service } = make();
    const admin = await service.create({
      name: 'A',
      email: 'a@x',
      password: 'Forte123!',
    } as never);
    expect(admin).not.toHaveProperty('password');

    await expect(
      make({}, { existingUser: { id: 'u' } }).service.create({
        email: 'a@x',
        password: 'x',
      } as never),
    ).rejects.toThrow(BadRequestException);
  });

  it('login é só de admin e devolve { admin, tokens }', async () => {
    const { service, auth } = make();
    const res = await service.logIn('a@x', 'pw');
    expect(auth.login).toHaveBeenCalledWith('a@x', 'pw', { adminOnly: true });
    expect(res).toEqual({
      admin: { id: 'a1' },
      accessToken: 'a',
      refreshToken: 'r',
    });
  });

  it('troca de senha: só a própria e com confirmação igual [S04]', async () => {
    const { service, auth } = make();
    const me = { sub: 'a1' } as never;
    await expect(
      service.updatePassword(me, 'a2', {
        password: 'x',
        newPassword: 'Nova123!',
      } as never),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.updatePassword(me, 'a1', {
        password: 'x',
        newPassword: 'Nova123!',
        confirmNewPassword: 'Outra123!',
      } as never),
    ).rejects.toThrow(BadRequestException);
    await service.updatePassword(me, 'a1', {
      password: 'x',
      newPassword: 'Nova123!',
    } as never);
    expect(auth.changePassword).toHaveBeenCalledWith('a1', 'x', 'Nova123!');
  });

  it('inexistente é 404 em findOne/update/remove', async () => {
    const { service } = make();
    await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
    await expect(service.update('x', {})).rejects.toThrow(NotFoundException);
    await expect(service.remove('x')).rejects.toThrow(NotFoundException);
  });

  it('contagens do painel', async () => {
    const { service } = make();
    expect(await service.countData()).toEqual({
      totalUsers: 10,
      totalSellers: 2,
      totalAdmins: 0,
      totalTemplates: 2,
      totalBusiness: 2,
    });
  });
});
