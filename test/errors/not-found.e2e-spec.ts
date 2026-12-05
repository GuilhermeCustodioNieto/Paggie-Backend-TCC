import { randomUUID } from 'node:crypto';
import { createTestApp, TestApp } from '../support/test-app';

/** Registro inexistente é 404, nunca 500 (antes: `throw new Error`). */
describe('Inexistente → 404 (ET.3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it.each([
    ['patch', () => `/cart/${randomUUID()}`, { coupon: 5 }],
    ['get', () => `/addresses/user/${randomUUID()}`, undefined],
  ] as const)('%s %s', async (method, path, body) => {
    const admin = await t.auth.as('ADMIN');
    const req = t.api()[method](path()).set(admin.header);
    const res = await (body ? req.send(body) : req);
    expect(res.status).toBe(404);
  });
});
