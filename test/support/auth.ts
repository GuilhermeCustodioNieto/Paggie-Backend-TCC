import { Admin } from '../../src/admin/entities/admin.entity';
import { Seller } from '../../src/seller/entities/seller.entity';
import { User } from '../../src/user/entities/user.entity';
import { Factories } from './factories';
import type { ApiClient } from './test-app';

export interface Session<T extends User = User> {
  user: T;
  password: string;
  token: string;
  /** Header pronto: `.set(session.header)`. */
  header: { Authorization: string };
}

/**
 * Obtém tokens pelos endpoints reais de login: os testes exercitam o mesmo
 * fluxo do front e acompanham mudanças no payload do JWT.
 */
export class AuthHelper {
  constructor(
    private readonly api: () => ApiClient,
    private readonly factories: Factories,
  ) {}

  login(email: string, password: string): Promise<string> {
    return this.requestToken('/users/login', email, password);
  }

  loginAdmin(email: string, password: string): Promise<string> {
    return this.requestToken('/admin/login', email, password);
  }

  /** Cria um usuário do papel pedido e devolve a sessão autenticada. */
  async as(role: 'COMMON'): Promise<Session>;
  async as(role: 'SELLER'): Promise<Session & { seller: Seller }>;
  async as(role: 'ADMIN'): Promise<Session<Admin>>;
  async as(
    role: 'COMMON' | 'SELLER' | 'ADMIN',
  ): Promise<Session & { seller?: Seller }> {
    if (role === 'ADMIN') {
      const { entity, password } = await this.factories.admin();
      const token = await this.loginAdmin(entity.email, password);
      return this.session(entity, password, token);
    }
    if (role === 'SELLER') {
      const created = await this.factories.seller();
      const token = await this.login(created.entity.email, created.password);
      return {
        ...this.session(created.entity, created.password, token),
        seller: created.seller,
      };
    }
    const { entity, password } = await this.factories.user();
    const token = await this.login(entity.email, password);
    return this.session(entity, password, token);
  }

  private async requestToken(
    path: string,
    email: string,
    password: string,
  ): Promise<string> {
    const res = await this.api().post(path).send({ email, password });
    const body = res.body as { accessToken?: string };
    if (res.status >= 300 || !body.accessToken) {
      throw new Error(
        `Login em ${path} falhou (${res.status}): ${JSON.stringify(res.body)}`,
      );
    }
    return body.accessToken;
  }

  private session<T extends User>(
    user: T,
    password: string,
    token: string,
  ): Session<T> {
    return {
      user,
      password,
      token,
      header: { Authorization: `Bearer ${token}` },
    };
  }
}
