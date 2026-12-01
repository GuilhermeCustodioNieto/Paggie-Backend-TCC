import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('gera hash salt.hash e confere a senha certa', async () => {
    const stored = await service.hash('Senha123');
    expect(stored).toMatch(/^[0-9a-f]{16}\.[0-9a-f]{64}$/);
    await expect(service.verify('Senha123', stored)).resolves.toBe(true);
    await expect(service.verify('Outra123', stored)).resolves.toBe(false);
  });

  it('usa salt aleatório', async () => {
    expect(await service.hash('x')).not.toBe(await service.hash('x'));
  });

  it.each([undefined, '', 'semponto', 'abc.123', 'zz.zz'])(
    'recusa hash ausente ou malformado (%p)',
    async (stored) => {
      await expect(service.verify('Senha123', stored)).resolves.toBe(false);
    },
  );

  it('impressão digital muda quando o hash muda', async () => {
    const a = await service.hash('a');
    const b = await service.hash('a');
    expect(service.fingerprint(a)).toHaveLength(16);
    expect(service.fingerprint(a)).toBe(service.fingerprint(a));
    expect(service.fingerprint(a)).not.toBe(service.fingerprint(b));
  });
});
