import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PasswordService } from 'src/config/security/password.service';
import { TokenService } from 'src/config/security/token.service';
import { User } from 'src/user/entities/user.entity';
import { AuthService } from './auth.service';

const passwords = new PasswordService();
const tokens = new TokenService(
  new JwtService(),
  new ConfigService({ JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-chars' }),
);

async function setup(overrides: Partial<User> = {}) {
  const user = {
    id: 'u1',
    email: 'a@b.com',
    password: await passwords.hash('Senha123'),
    status: 'ACTIVE',
    accessLevel: { name: 'COMMON' },
    ...overrides,
  } as User;
  const repo = { update: jest.fn() };
  const service = new AuthService(repo as never, passwords, tokens);
  const find = jest
    .spyOn(service, 'findWithPassword')
    .mockImplementation(({ email, id }) =>
      Promise.resolve(
        (email && email === user.email) || (id && id === user.id) ? user : null,
      ),
    );
  return { service, repo, user, find };
}

describe('AuthService', () => {
  describe('login', () => {
    it('devolve tokens e usuário sem senha', async () => {
      const { service } = await setup();
      const res = await service.login('a@b.com', 'Senha123');
      expect(res.user).not.toHaveProperty('password');
      expect(tokens.verifyAccess(res.accessToken).sub).toBe('u1');
      expect(tokens.verifyRefresh(res.refreshToken).sub).toBe('u1');
    });

    it('mesma mensagem para e-mail ou senha errados', async () => {
      const { service } = await setup();
      const a = service
        .login('x@b.com', 'Senha123')
        .catch((e: Error) => e.message);
      const b = service
        .login('a@b.com', 'errada')
        .catch((e: Error) => e.message);
      expect(await a).toBe(await b);
    });

    it('adminOnly recusa quem não é ADMIN', async () => {
      const { service } = await setup();
      await expect(
        service.login('a@b.com', 'Senha123', { adminOnly: true }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('recusa usuário inativo', async () => {
      const { service } = await setup({ status: 'BLOCKED' });
      await expect(service.login('a@b.com', 'Senha123')).rejects.toThrow(
        'Sem permissão para entrar!',
      );
    });
  });

  describe('refresh', () => {
    it('emite tokens novos', async () => {
      const { service, user } = await setup();
      const { refreshToken } = service.issue(user);
      await expect(service.refresh(refreshToken)).resolves.toHaveProperty(
        'accessToken',
      );
    });

    it('recusa após troca de senha ou bloqueio', async () => {
      const { service, user } = await setup();
      const { refreshToken } = service.issue(user);
      user.password = await passwords.hash('Nova123');
      await expect(service.refresh(refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );

      const blocked = await setup({ status: 'BLOCKED' });
      const token = blocked.service.issue(blocked.user).refreshToken;
      await expect(blocked.service.refresh(token)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('reset de senha', () => {
    it('createResetToken devolve null para e-mail desconhecido', async () => {
      const { service } = await setup();
      await expect(service.createResetToken('x@b.com')).resolves.toBeNull();
    });

    it('troca a senha com token válido e recusa token já usado', async () => {
      const { service, repo, user } = await setup();
      const { token } = (await service.createResetToken('a@b.com'))!;

      await service.resetPassword(token, 'Nova123');
      const [, { password }] = repo.update.mock.calls[0] as [
        string,
        { password: string },
      ];
      await expect(passwords.verify('Nova123', password)).resolves.toBe(true);

      user.password = password;
      await expect(service.resetPassword(token, 'Outra123')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('changePassword', () => {
    it('exige a senha atual', async () => {
      const { service, repo } = await setup();
      await expect(
        service.changePassword('u1', 'errada', 'Nova123'),
      ).rejects.toThrow(UnauthorizedException);
      await expect(
        service.changePassword('u1', undefined, 'Nova123'),
      ).rejects.toThrow(UnauthorizedException);
      expect(repo.update).not.toHaveBeenCalled();
      await service.changePassword('u1', 'Senha123', 'Nova123');
      expect(repo.update).toHaveBeenCalledTimes(1);
    });
  });
});
