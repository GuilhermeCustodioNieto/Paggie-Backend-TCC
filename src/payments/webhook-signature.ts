import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Confere o header `x-signature` do webhook do Mercado Pago:
 * `ts=<epoch>,v1=<hmac>`, onde o HMAC-SHA256 (hex) é calculado com o segredo
 * do painel sobre `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`.
 * Rejeita assinaturas mais velhas que `maxAgeSeconds` (replay).
 */
export function verifyWebhookSignature(params: {
  secret: string;
  signature: string | undefined;
  requestId: string | undefined;
  dataId: string | undefined;
  now?: number;
  maxAgeSeconds?: number;
}): boolean {
  const { secret, signature, requestId, dataId } = params;
  if (!signature || !dataId) return false;

  const parts = Object.fromEntries(
    signature.split(',').map((part) => {
      const [key, ...rest] = part.trim().split('=');
      return [key, rest.join('=')];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1 || !/^\d+$/.test(ts) || !/^[0-9a-f]+$/i.test(v1)) return false;

  // O MP manda ts em milissegundos ou segundos, conforme a versão.
  const tsSeconds = ts.length > 10 ? Number(ts) / 1000 : Number(ts);
  const nowSeconds = (params.now ?? Date.now()) / 1000;
  if (Math.abs(nowSeconds - tsSeconds) > (params.maxAgeSeconds ?? 300)) {
    return false;
  }

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};${requestId ? `request-id:${requestId};` : ''}ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(v1, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Gera uma assinatura válida (testes e ferramentas locais). */
export function signWebhook(
  secret: string,
  dataId: string,
  requestId: string,
  ts: number = Math.floor(Date.now() / 1000),
): string {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac('sha256', secret).update(manifest).digest('hex');
  return `ts=${ts},v1=${v1}`;
}
