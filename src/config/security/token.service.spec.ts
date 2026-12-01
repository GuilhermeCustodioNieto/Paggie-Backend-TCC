import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { TokenService } from './token.service';

const SECRET = 'segredo-de-teste-com-pelo-menos-32-chars';

function make(env: Record<string, string> = {}) {
  const config = new ConfigService({ JWT_SECRET: SECRET, ...env });
  return new TokenService(new JwtService(), config);
}

const subject = {
  id: 'u1',
  accessLevel: { name: 'SELLER' },
  status: 'ACTIVE' as const,
};

describe('TokenService', () => {
  it('access token tem payload mínimo e expira em 1h por padrão', () => {
    const tokens = make();
    const payload = tokens.verifyAccess(
      tokens.signAccess(subject),
    ) as unknown as Record<string, unknown>;
    expect(payload).toMatchObject({
      sub: 'u1',
      accessLevel: 'SELLER',
      status: 'ACTIVE',
      typ: 'access',
    });
    expect(payload).not.toHaveProperty('seller');
    expect(Number(payload.exp) - Number(payload.iat)).toBe(3600);
  });

  it('usa COMMON quando o usuário não tem nível de acesso', () => {
    const tokens = make();
    const token = tokens.signAccess({ ...subject, accessLevel: null });
    expect(tokens.verifyAccess(token).accessLevel).toBe('COMMON');
  });

  it('respeita JWT_EXPIRES_IN', () => {
    const tokens = make({ JWT_EXPIRES_IN: '5m' });
    const payload = tokens.verifyAccess(
      tokens.signAccess(subject),
    ) as unknown as Record<string, number>;
    expect(payload.exp - payload.iat).toBe(300);
  });

  it('cada propósito só é aceito no seu verificador', () => {
    const tokens = make();
    const access = tokens.signAccess(subject);
    const refresh = tokens.signRefresh('u1', 'fp');
    const reset = tokens.signReset('u1', 'fp');

    expect(tokens.verifyReset(reset)).toMatchObject({ sub: 'u1', pwd: 'fp' });
    expect(tokens.verifyRefresh(refresh)).toMatchObject({
      sub: 'u1',
      pwd: 'fp',
    });

    expect(() => tokens.verifyAccess(reset)).toThrow(UnauthorizedException);
    expect(() => tokens.verifyAccess(refresh)).toThrow(UnauthorizedException);
    expect(() => tokens.verifyReset(access)).toThrow(UnauthorizedException);
    expect(() => tokens.verifyReset(refresh)).toThrow(UnauthorizedException);
    expect(() => tokens.verifyRefresh(reset)).toThrow(UnauthorizedException);
  });

  it('rejeita token de outro segredo, sem typ ou lixo', () => {
    const tokens = make();
    const jwt = new JwtService();
    expect(() =>
      tokens.verifyAccess(jwt.sign({ sub: 'u1' }, { secret: 'x'.repeat(32) })),
    ).toThrow(UnauthorizedException);
    expect(() =>
      tokens.verifyAccess(
        jwt.sign(
          { sub: 'u1', accessLevel: 'ADMIN', status: 'ACTIVE' },
          { secret: SECRET },
        ),
      ),
    ).toThrow(UnauthorizedException);
    expect(() => tokens.verifyAccess('lixo')).toThrow(UnauthorizedException);
  });
});
