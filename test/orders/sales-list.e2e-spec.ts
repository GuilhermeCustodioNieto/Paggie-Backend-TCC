import { OrderStatus } from '../../src/orders/entities/order.entity';
import { createTestApp, TestApp } from '../support/test-app';

/** Painel de vendas: `GET /orders?scope=sales` só traz pedidos das lojas do usuário. */
describe('GET /orders?scope=sales', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('vendedor vê só o que vendeu, não o que comprou; filtro de status vale', async () => {
    const seller = await t.auth.as('SELLER');
    const other = await t.auth.as('SELLER');
    const buyer = await t.auth.as('COMMON');
    const mine = await t.factories.business({ seller: seller.seller });
    const theirs = await t.factories.business({ seller: other.seller });

    const sold = await t.factories.order({
      user: buyer.user,
      business: mine,
      status: OrderStatus.PAID,
    });
    await t.factories.order({
      user: buyer.user,
      business: mine,
      status: OrderStatus.DELIVERED,
    });
    // O vendedor também compra de outra loja: não entra no painel de vendas.
    await t.factories.order({ user: seller.user, business: theirs });

    const all = await t
      .api()
      .get('/orders')
      .query({ scope: 'sales' })
      .set(seller.header)
      .expect(200);
    expect((all.body as { total: number }).total).toBe(2);

    const paid = await t
      .api()
      .get('/orders')
      .query({ scope: 'sales', status: 'PAID' })
      .set(seller.header)
      .expect(200);
    expect(
      (paid.body as { items: { id: string }[] }).items.map((o) => o.id),
    ).toEqual([sold.id]);

    // Sem scope: compras e vendas (comportamento anterior).
    const both = await t.api().get('/orders').set(seller.header).expect(200);
    expect((both.body as { total: number }).total).toBe(3);
  });

  it('scope=purchases traz só as compras; valor inválido é 400', async () => {
    const seller = await t.auth.as('SELLER');
    const other = await t.auth.as('SELLER');
    const mine = await t.factories.business({ seller: seller.seller });
    await t.factories.order({ business: mine });
    await t.factories.order({
      user: seller.user,
      business: await t.factories.business({ seller: other.seller }),
    });

    const res = await t
      .api()
      .get('/orders')
      .query({ scope: 'purchases' })
      .set(seller.header)
      .expect(200);
    expect((res.body as { total: number }).total).toBe(1);
    await t
      .api()
      .get('/orders')
      .query({ scope: 'tudo' })
      .set(seller.header)
      .expect(400);
  });
});
