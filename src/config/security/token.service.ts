import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac } from 'crypto';
import { AuthUser, Role, UserStatus } from './auth-user';

export type TokenPurpose = 'access' | 'refresh' | 'reset';

interface SubjectToken {
  sub: string;
  typ: TokenPurpose;
  /** Impressão digital da senha (refresh/reset): troca de senha invalida o token. */
  pwd?: string;
}

export interface TokenSubject {
  id: string;
  accessLevel?: { name: string } | null;
  status: UserStatus;
}

const DEFAULT_TTL: Record<TokenPurpose, string> = {
  access: '1h',
  refresh: '7d',
  reset: '15m',
};

/**
 * Emite e confere os tokens da API. Cada propósito usa um segredo derivado
 * diferente do `JWT_SECRET`: um token de reset nunca é aceito como acesso.
 */
@Injectable()
export class TokenService {
  private readonly secrets: Record<TokenPurpose, string>;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    const master = this.config.getOrThrow<string>('JWT_SECRET');
    const derive = (purpose: string) =>
      createHmac('sha256', master).update(`paggie:${purpose}`).digest('base64');
    this.secrets = {
      access: master,
      refresh: derive('refresh'),
      reset: derive('reset'),
    };
  }

  private ttl(purpose: TokenPurpose): string {
    const key = {
      access: 'JWT_EXPIRES_IN',
      refresh: 'JWT_REFRESH_EXPIRES_IN',
      reset: 'JWT_RESET_EXPIRES_IN',
    }[purpose];
    return this.config.get<string>(key) ?? DEFAULT_TTL[purpose];
  }

  private sign(payload: object, purpose: TokenPurpose): string {
    return this.jwt.sign(payload, {
      secret: this.secrets[purpose],
      expiresIn: this.ttl(purpose) as never,
    });
  }

  /** Payload mínimo: `sub`, `accessLevel`, `status` [S18]. */
  signAccess(user: TokenSubject): string {
    const payload: AuthUser = {
      sub: user.id,
      accessLevel: (user.accessLevel?.name ?? 'COMMON') as Role,
      status: user.status,
      typ: 'access',
    };
    return this.sign(payload, 'access');
  }

  signRefresh(userId: string, passwordFingerprint: string): string {
    return this.sign(
      { sub: userId, typ: 'refresh', pwd: passwordFingerprint },
      'refresh',
    );
  }

  signReset(userId: string, passwordFingerprint: string): string {
    return this.sign(
      { sub: userId, typ: 'reset', pwd: passwordFingerprint },
      'reset',
    );
  }

  verifyAccess(token: string): AuthUser {
    const payload = this.verify<AuthUser>(token, 'access');
    if (!payload.accessLevel || !payload.status) {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }
    return payload;
  }

  verifyRefresh(token: string): Required<SubjectToken> {
    return this.verify<Required<SubjectToken>>(token, 'refresh');
  }

  verifyReset(token: string): Required<SubjectToken> {
    return this.verify<Required<SubjectToken>>(token, 'reset');
  }

  private verify<T extends { typ: TokenPurpose; sub: string }>(
    token: string,
    purpose: TokenPurpose,
  ): T {
    let payload: T;
    try {
      payload = this.jwt.verify<T>(token, { secret: this.secrets[purpose] });
    } catch {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }
    if (payload.typ !== purpose || !payload.sub) {
      throw new UnauthorizedException('Token JWT inválido ou expirado');
    }
    return payload;
  }
}
