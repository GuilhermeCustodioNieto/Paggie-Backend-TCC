import { OrderStatus } from '../../src/orders/entities/order.entity';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

describe('Moderação: denúncias, aprovação e bloqueio (P3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function publicShop(status = Status.ACTIVE) {
    const business = await t.factories.business({ status });
    const site = await t.factories.site({
      business,
      type: TypeSite.POSTED_PAGE,
    });
    return { business, site };
  }

  it('denúncia de loja entra na fila; admin resolve bloqueando; a loja some do público', async () => {
    const { business, site } = await publicShop();
    const reporter = await t.auth.as('COMMON');
    const admin = await t.auth.as('ADMIN');
    await t.api().get(`/site/public/${site.slug}`).expect(200); // aquece o cache

    const created = await t
      .api()
      .post('/business-report')
      .set(reporter.header)
      .send({ businessId: business.id, description: 'Golpe: não entrega' })
      .expect(201);
    await t
      .api()
      .post('/business-report')
      .set(reporter.header)
      .send({ businessId: business.id, description: 'De novo' })
      .expect(409);

    const queue = await t
      .api()
      .get('/admin/moderation/reports')
      .query({ kind: 'business' })
      .set(admin.header)
      .expect(200);
    expect((queue.body as { total: number }).total).toBe(1);
    expect(
      (
        await t
          .api()
          .get('/admin/moderation/reports/open-counts')
          .set(admin.header)
      ).body,
    ).toEqual({ business: 1, product: 0 });

    const id = (created.body as { id: string }).id;
    await t
      .api()
      .post(`/admin/moderation/reports/business/${id}/resolve`)
      .set(admin.header)
      .send({
        decision: 'RESOLVED',
        response: 'Loja bloqueada',
        blockBusiness: true,
      })
      .expect(201);

    await t.api().get(`/site/public/${site.slug}`).expect(404);
    const left = await t
      .api()
      .get('/admin/moderation/reports')
      .query({ kind: 'business' })
      .set(admin.header);
    expect((left.body as { total: number }).total).toBe(0);
  });

  it('denúncia de produto descartada não bloqueia nada', async () => {
    const { business } = await publicShop();
    const buyer = await t.auth.as('COMMON');
    const product = await t.factories.product({ business });
    await t.factories.order({
      user: buyer.user,
      business,
      status: OrderStatus.DELIVERED,
      items: [{ product, quantity: 1 }],
    });
    const admin = await t.auth.as('ADMIN');
    const report = await t
      .api()
      .post('/report')
      .set(buyer.header)
      .send({ productId: product.id, reason: 'Produto falsificado' })
      .expect(201);

    await t
      .api()
      .post(
        `/admin/moderation/reports/product/${(report.body as { id: string }).id}/resolve`,
      )
      .set(admin.header)
      .send({ decision: 'DISMISSED', blockBusiness: true })
      .expect(201);

    const [row] = await t.sql<{ status: string }>(
      'SELECT status FROM tb_business WHERE id = $1',
      [business.id],
    );
    expect(row.status).toBe('ACTIVE');
  });

  it('aprovação: loja em análise não aparece; admin aprova e passa a aparecer', async () => {
    const { business, site } = await publicShop(Status.UNDER_ANALYSIS);
    const admin = await t.auth.as('ADMIN');
    await t.api().get(`/site/public/${site.slug}`).expect(404);
    expect(
      ((await t.api().get('/business')).body as { total: number }).total,
    ).toBe(0);

    await t
      .api()
      .patch(`/admin/moderation/business/${business.id}/status`)
      .set(admin.header)
      .send({ status: 'ACTIVE' })
      .expect(200);

    expect(
      ((await t.api().get('/business')).body as { total: number }).total,
    ).toBe(1);
  });

  it('bloquear usuário: a renovação do token é recusada; admin não bloqueia admin', async () => {
    const victim = await t.auth.as('COMMON');
    const admin = await t.auth.as('ADMIN');
    const login = await t
      .api()
      .post('/users/login')
      .send({ email: victim.user.email, password: victim.password })
      .expect(200);
    const { refreshToken } = login.body as { refreshToken: string };

    await t
      .api()
      .patch(`/admin/moderation/users/${victim.user.id}/status`)
      .set(admin.header)
      .send({ status: 'BLOCKED' })
      .expect(200);
    await t.api().post('/auth/refresh').send({ refreshToken }).expect(401);

    const other = await t.auth.as('ADMIN');
    await t
      .api()
      .patch(`/admin/moderation/users/${other.user.id}/status`)
      .set(admin.header)
      .send({ status: 'BLOCKED' })
      .expect(403);
  });

  it('só ADMIN acessa a moderação', async () => {
    const seller = await t.auth.as('SELLER');
    await t
      .api()
      .get('/admin/moderation/reports')
      .query({ kind: 'business' })
      .set(seller.header)
      .expect(403);
  });
});
