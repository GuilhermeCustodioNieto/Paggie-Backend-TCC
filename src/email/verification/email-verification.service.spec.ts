import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailVerification } from './email-verification.entity';
import {
  CODE_TTL_MS,
  EmailVerificationService,
  MAX_ATTEMPTS,
  VERIFIED_TTL_MS,
} from './email-verification.service';

function setup() {
  const rows = new Map<string, EmailVerification>();
  const repo = {
    upsert: jest.fn((row: EmailVerification) => {
      rows.set(row.email, { ...row, id: row.email } as EmailVerification);
      return Promise.resolve();
    }),
    findOne: jest.fn(({ where }: { where: { email: string } }) =>
      Promise.resolve(rows.get(where.email) ?? null),
    ),
    increment: jest.fn(({ id }: { id: string }) => {
      rows.get(id)!.attempts += 1;
      return Promise.resolve();
    }),
    update: jest.fn((id: string, patch: Partial<EmailVerification>) => {
      Object.assign(rows.get(id)!, patch);
      return Promise.resolve();
    }),
    delete: jest.fn((id: string) => {
      rows.delete(id);
      return Promise.resolve();
    }),
  };
  const service = new EmailVerificationService(
    repo as never,
    new ConfigService({
      JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-chars',
    }),
  );
  return { service, rows };
}

const t0 = new Date('2026-01-01T12:00:00Z');
const later = (ms: number) => new Date(t0.getTime() + ms);

describe('EmailVerificationService', () => {
  it('gera código de 6 dígitos e guarda só o hash, com e-mail normalizado', async () => {
    const { service, rows } = setup();
    const code = await service.issue('  A@B.com ', t0);
    expect(code).toMatch(/^\d{6}$/);
    const row = rows.get('a@b.com')!;
    expect(row.codeHash).not.toContain(code);
    expect(row.expiresAt).toEqual(later(CODE_TTL_MS));
  });

  it('confirma com o código certo e libera um único cadastro', async () => {
    const { service } = setup();
    const code = await service.issue('a@b.com', t0);
    await expect(service.confirm('A@b.com', code, t0)).resolves.toEqual({
      verified: true,
    });
    await expect(service.consume('a@b.com', t0)).resolves.toBeUndefined();
    await expect(service.consume('a@b.com', t0)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('recusa código errado, expirado e após o limite de tentativas', async () => {
    const { service } = setup();
    const code = await service.issue('a@b.com', t0);
    const wrong = code === '123456' ? '654321' : '123456';

    await expect(
      service.confirm('a@b.com', code, later(CODE_TTL_MS + 1)),
    ).rejects.toThrow(BadRequestException);
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      await expect(service.confirm('a@b.com', wrong, t0)).rejects.toThrow(
        BadRequestException,
      );
    }
    await expect(service.confirm('a@b.com', code, t0)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('novo código invalida o anterior', async () => {
    const { service } = setup();
    const first = await service.issue('a@b.com', t0);
    let second = await service.issue('a@b.com', t0);
    while (second === first) second = await service.issue('a@b.com', t0);
    await expect(service.confirm('a@b.com', first, t0)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('cadastro exige confirmação recente', async () => {
    const { service } = setup();
    await expect(service.consume('a@b.com', t0)).rejects.toThrow(
      'E-mail não validado',
    );
    const code = await service.issue('a@b.com', t0);
    await service.issue('b@b.com', t0);
    await expect(service.consume('b@b.com', t0)).rejects.toThrow(
      BadRequestException,
    );
    await service.confirm('a@b.com', code, t0);
    await expect(
      service.consume('a@b.com', later(VERIFIED_TTL_MS + 1)),
    ).rejects.toThrow(BadRequestException);
  });
});
