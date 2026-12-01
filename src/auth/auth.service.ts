import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PasswordService } from 'src/config/security/password.service';
import { TokenService } from 'src/config/security/token.service';
import { User } from 'src/user/entities/user.entity';
import { PublicUser, toPublicUser } from 'src/user/user.presenter';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

const INVALID_CREDENTIALS = 'Credenciais inválidas';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
  ) {}

  /** Usuário com a coluna `password` (que é `select: false`). */
  findWithPassword(where: { email?: string; id?: string }) {
    const qb = this.users
      .createQueryBuilder('user')
      .addSelect('user.password')
      .leftJoinAndSelect('user.accessLevel', 'accessLevel')
      .leftJoinAndSelect('user.seller', 'seller')
      .leftJoinAndSelect('seller.plan', 'plan');
    if (where.email) qb.where('LOWER(user.email) = LOWER(:email)', where);
    else qb.where('user.id = :id', where);
    return qb.getOne();
  }

  /**
   * Login por e-mail e senha. Mensagem única para e-mail ou senha errados [S20].
   * `adminOnly` restringe ao painel administrativo.
   */
  async login(
    email: string,
    password: string,
    options: { adminOnly?: boolean } = {},
  ): Promise<AuthTokens & { user: PublicUser }> {
    const user = await this.findWithPassword({ email });
    const valid = await this.passwords.verify(password, user?.password);
    if (!user || !valid) throw new UnauthorizedException(INVALID_CREDENTIALS);

    if (options.adminOnly && user.accessLevel?.name !== 'ADMIN') {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Sem permissão para entrar!');
    }

    return { user: toPublicUser(user), ...this.issue(user) };
  }

  /** Emite access + refresh. `user` precisa ter `password` e `accessLevel`. */
  issue(user: User): AuthTokens {
    return {
      accessToken: this.tokens.signAccess(user),
      refreshToken: this.tokens.signRefresh(
        user.id,
        this.passwords.fingerprint(user.password),
      ),
    };
  }

  /** Emite tokens novos relendo o usuário do banco (status/papel atuais). */
  async issueFor(userId: string): Promise<AuthTokens & { user: PublicUser }> {
    const user = await this.findWithPassword({ id: userId });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    return { user: toPublicUser(user), ...this.issue(user) };
  }

  /**
   * Troca um refresh token por tokens novos. Senha alterada ou usuário
   * inativo invalidam o refresh [S18].
   */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const payload = this.tokens.verifyRefresh(refreshToken);
    const user = await this.findWithPassword({ id: payload.sub });
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      this.passwords.fingerprint(user.password) !== payload.pwd
    ) {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }
    return this.issue(user);
  }

  /** Token de reset para o e-mail, ou `null` se o e-mail não existe. */
  async createResetToken(
    email: string,
  ): Promise<{ user: User; token: string } | null> {
    const user = await this.findWithPassword({ email });
    if (!user) return null;
    const token = this.tokens.signReset(
      user.id,
      this.passwords.fingerprint(user.password),
    );
    return { user, token };
  }

  /**
   * Redefine a senha a partir do token do e-mail [S02, S14]. O token é de uso
   * único: depois da troca, a impressão digital da senha muda.
   */
  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ success: true }> {
    const payload = this.tokens.verifyReset(token);
    const user = await this.findWithPassword({ id: payload.sub });
    if (!user || this.passwords.fingerprint(user.password) !== payload.pwd) {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }
    await this.users.update(user.id, {
      password: await this.passwords.hash(newPassword),
    });
    return { success: true };
  }

  /** Troca de senha do próprio usuário, exigindo a senha atual [S04]. */
  async changePassword(
    userId: string,
    currentPassword: string | undefined,
    newPassword: string,
  ): Promise<{ success: true }> {
    const user = await this.findWithPassword({ id: userId });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');
    if (!(await this.passwords.verify(currentPassword ?? '', user.password))) {
      throw new UnauthorizedException('Senha atual incorreta');
    }
    await this.users.update(user.id, {
      password: await this.passwords.hash(newPassword),
    });
    return { success: true };
  }
}
