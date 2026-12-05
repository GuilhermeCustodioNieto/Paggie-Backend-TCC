import { signWebhook, verifyWebhookSignature } from './webhook-signature';

const secret = 'segredo-do-painel';
const now = 1_800_000_000_000;
const ts = now / 1000;

describe('verifyWebhookSignature', () => {
  const valid = () => ({
    secret,
    signature: signWebhook(secret, '123456', 'req-1', ts),
    requestId: 'req-1',
    dataId: '123456',
    now,
  });

  it('aceita a assinatura correta', () => {
    expect(verifyWebhookSignature(valid())).toBe(true);
  });

  it.each([
    ['outro segredo', { secret: 'outro' }],
    ['outro pagamento', { dataId: '999' }],
    ['outro request-id', { requestId: 'req-2' }],
    ['sem assinatura', { signature: undefined }],
    ['assinatura malformada', { signature: 'lixo' }],
    ['v1 com tamanho errado', { signature: `ts=${ts},v1=abcd` }],
  ])('recusa %s', (_case, override) => {
    expect(verifyWebhookSignature({ ...valid(), ...override })).toBe(false);
  });

  it('recusa assinatura antiga (replay)', () => {
    expect(verifyWebhookSignature({ ...valid(), now: now + 10 * 60_000 })).toBe(
      false,
    );
  });

  it('aceita ts em milissegundos', () => {
    const signature = signWebhook(secret, 'abc', 'r', now).replace(
      /^ts=\d+/,
      `ts=${now}`,
    );
    // a assinatura foi calculada sobre ts em ms também
    expect(
      verifyWebhookSignature({
        secret,
        signature: signWebhook(secret, 'abc', 'r', now),
        requestId: 'r',
        dataId: 'abc',
        now,
      }),
    ).toBe(true);
    expect(signature).toContain(`ts=${now}`);
  });
});
