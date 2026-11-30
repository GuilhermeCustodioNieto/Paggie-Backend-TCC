import { createTestApp, TestApp } from '../support/test-app';

describe('GET /orders/stats/sales-by-seller', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(() => t.reset());

  afterAll(() => t.close());

  it('conta os pedidos pelo vendedor dono do negócio (não pelo comprador)', async () => {
    const a = await t.factories.seller();
    const b = await t.factories.seller();
    const bizA = await t.factories.business({ seller: a.seller });
    const bizB = await t.factories.business({ seller: b.seller });
    const buyer = (await t.factories.user()).entity;
    await t.factories.order({ user: buyer, business: bizA });
    await t.factories.order({ user: buyer, business: bizA });
    await t.factories.order({ user: buyer, business: bizB });
    const session = await t.auth.as('ADMIN');

    const res = await t
      .api()
      .get('/orders/stats/sales-by-seller')
      .set(session.header)
      .expect(200);

    expect(res.body).toEqual(
      expect.arrayContaining([
        { sellerId: a.seller.id, salesCount: 2 },
        { sellerId: b.seller.id, salesCount: 1 },
      ]),
    );
    expect(res.body).toHaveLength(2);
  });
});
