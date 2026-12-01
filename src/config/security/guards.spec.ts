import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthUser } from './auth-user';
import { getAuthUser } from './current-user.decorator';
import { JwtAuthGuard } from './JwtAuthGuard';
import { RolesGuard } from './RolesGuard';
import { StatusGuard } from './StatusGuard';
import { TokenService } from './token.service';

const tokens = new TokenService(
  new JwtService(),
  new ConfigService({ JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-chars' }),
);

function context(
  request: { headers: Record<string, string>; user?: AuthUser },
  meta: { isPublic?: boolean; roles?: string[] } = {},
) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) =>
      key === 'isPublic' ? meta.isPublic : meta.roles,
    ),
  } as unknown as Reflector;
  const ctx = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  return { ctx, reflector, request };
}

const bearer = (status: AuthUser['status'] = 'ACTIVE', level = 'COMMON') => ({
  authorization: `Bearer ${tokens.signAccess({ id: 'u1', status, accessLevel: { name: level } })}`,
});

describe('JwtAuthGuard', () => {
  it('popula request.user com token válido', () => {
    const { ctx, reflector, request } = context({ headers: bearer() });
    expect(new JwtAuthGuard(tokens, reflector).canActivate(ctx)).toBe(true);
    expect(request.user).toMatchObject({ sub: 'u1', typ: 'access' });
  });

  it('401 sem token ou com token inválido', () => {
    const none = context({ headers: {} });
    expect(() =>
      new JwtAuthGuard(tokens, none.reflector).canActivate(none.ctx),
    ).toThrow(UnauthorizedException);
    const bad = context({ headers: { authorization: 'Bearer lixo' } });
    expect(() =>
      new JwtAuthGuard(tokens, bad.reflector).canActivate(bad.ctx),
    ).toThrow(UnauthorizedException);
    const basic = context({ headers: { authorization: 'Basic abc' } });
    expect(() =>
      new JwtAuthGuard(tokens, basic.reflector).canActivate(basic.ctx),
    ).toThrow(UnauthorizedException);
  });

  it('rota pública: libera anônimo e ignora token inválido, mas aproveita o válido', () => {
    const anon = context(
      { headers: { authorization: 'Bearer lixo' } },
      { isPublic: true },
    );
    expect(new JwtAuthGuard(tokens, anon.reflector).canActivate(anon.ctx)).toBe(
      true,
    );
    expect(anon.request.user).toBeUndefined();

    const logged = context({ headers: bearer() }, { isPublic: true });
    new JwtAuthGuard(tokens, logged.reflector).canActivate(logged.ctx);
    expect(logged.request.user?.sub).toBe('u1');
  });
});

describe('StatusGuard', () => {
  const user = (status: AuthUser['status']): AuthUser => ({
    sub: 'u1',
    accessLevel: 'COMMON',
    status,
    typ: 'access',
  });

  it('libera ACTIVE e rotas públicas', () => {
    const active = context({ headers: {}, user: user('ACTIVE') });
    expect(new StatusGuard(active.reflector).canActivate(active.ctx)).toBe(
      true,
    );
    const pub = context({ headers: {} }, { isPublic: true });
    expect(new StatusGuard(pub.reflector).canActivate(pub.ctx)).toBe(true);
  });

  it.each(['BLOCKED', 'INACTIVE', 'UNDER_ANALYSIS'] as const)(
    '403 para %s',
    (status) => {
      const c = context({ headers: {}, user: user(status) });
      expect(() => new StatusGuard(c.reflector).canActivate(c.ctx)).toThrow(
        ForbiddenException,
      );
    },
  );
});

describe('RolesGuard', () => {
  const admin: AuthUser = {
    sub: 'a',
    accessLevel: 'ADMIN',
    status: 'ACTIVE',
    typ: 'access',
  };
  const common: AuthUser = { ...admin, accessLevel: 'COMMON' };

  it('sem @Roles libera', () => {
    const c = context({ headers: {}, user: common });
    expect(new RolesGuard(c.reflector).canActivate(c.ctx)).toBe(true);
  });

  it('aplica o papel exigido', () => {
    const ok = context({ headers: {}, user: admin }, { roles: ['ADMIN'] });
    expect(new RolesGuard(ok.reflector).canActivate(ok.ctx)).toBe(true);
    const denied = context({ headers: {}, user: common }, { roles: ['ADMIN'] });
    expect(() =>
      new RolesGuard(denied.reflector).canActivate(denied.ctx),
    ).toThrow(ForbiddenException);
    const anon = context({ headers: {} }, { roles: ['ADMIN'] });
    expect(() => new RolesGuard(anon.reflector).canActivate(anon.ctx)).toThrow(
      UnauthorizedException,
    );
  });
});

describe('@CurrentUser', () => {
  const user: AuthUser = {
    sub: 'u1',
    accessLevel: 'COMMON',
    status: 'ACTIVE',
    typ: 'access',
  };

  it('devolve o usuário ou um campo', () => {
    const { ctx } = context({ headers: {}, user });
    expect(getAuthUser(undefined, ctx)).toBe(user);
    expect(getAuthUser('sub', ctx)).toBe('u1');
  });

  it('401 sem usuário', () => {
    const { ctx } = context({ headers: {} });
    expect(() => getAuthUser(undefined, ctx)).toThrow(UnauthorizedException);
  });
});
