import { HealthIndicators } from '../../src/health/health-indicators';
import { createTestApp, TestApp } from '../support/test-app';

describe('Health e observabilidade (E1.4)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  afterAll(() => t.close());

  it('GET /health/live responde sem autenticação', async () => {
    await t.api().get('/health/live').expect(200, { status: 'ok' });
  });

  it('GET /health confere o banco', async () => {
    const res = await t.api().get('/health').expect(200);
    expect(res.body).toMatchObject({ database: 'up' });
  });

  it('dependência opcional fora do ar → degraded, não 503', async () => {
    t.app
      .get(HealthIndicators)
      .register('fake', () => Promise.reject(new Error('x')));

    const res = await t.api().get('/health').expect(200);

    expect(res.body).toMatchObject({ status: 'degraded', fake: 'down' });
  });

  it('métricas só para ADMIN, com percentis e cache', async () => {
    await t.api().get('/health/metrics').expect(401);
    const common = await t.auth.as('COMMON');
    await t.api().get('/health/metrics').set(common.header).expect(403);
    const admin = await t.auth.as('ADMIN');

    const res = await t
      .api()
      .get('/health/metrics')
      .set(admin.header)
      .expect(200);

    expect(res.body).toMatchObject({
      requests: {
        sample: expect.any(Number) as number,
        p95: expect.any(Number) as number,
      },
      cache: { hitRate: expect.any(Number) as number },
    });
  });

  it('toda resposta leva x-request-id; um id válido do proxy é mantido', async () => {
    const generated = await t.api().get('/health/live');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const kept = await t
      .api()
      .get('/health/live')
      .set('x-request-id', 'render-abc12345');
    expect(kept.headers['x-request-id']).toBe('render-abc12345');

    const rejected = await t
      .api()
      .get('/health/live')
      .set('x-request-id', 'bad id <script>');
    expect(rejected.headers['x-request-id']).not.toContain('script');
  });
});
