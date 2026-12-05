import { OrderStatus } from '../../src/orders/entities/order.entity';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

describe('Favoritos e painel do vendedor (P3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  describe('favoritos', () => {
    it('favoritar é idempotente; lista só lojas públicas; desfavoritar remove', async () => {
      const user = await t.auth.as('COMMON');
      const shop = await t.factories.business({
        status: Status.ACTIVE,
        name: 'Loja Boa',
      });
      await t.factories.site({ business: shop, type: TypeSite.POSTED_PAGE });
      const blocked = await t.factories.business({ status: Status.BLOCKED });

      await t.api().put(`/favorites/${shop.id}`).set(user.header).expect(204);
      await t.api().put(`/favorites/${shop.id}`).set(user.header).expect(204);
      await t
        .api()
        .put(`/favorites/${blocked.id}`)
        .set(user.header)
        .expect(204);

      const list = await t.api().get('/favorites').set(user.header).expect(200);
      expect(
        (list.body as { items: { name: string }[] }).items.map((b) => b.name),
      ).toEqual(['Loja Boa']);
      const ids = await t
        .api()
        .get('/favorites/ids')
        .set(user.header)
        .expect(200);
      expect(ids.body).toHaveLength(2);

      await t
        .api()
        .delete(`/favorites/${shop.id}`)
        .set(user.header)
        .expect(204);
      expect(
        (await t.api().get('/favorites/ids').set(user.header)).body,
      ).toEqual([blocked.id]);
    });

    it('loja inexistente → 404; sem login → 401', async () => {
      const user = await t.auth.as('COMMON');
      await t
        .api()
        .put('/favorites/0b6f3c43-4a0f-4f4b-9a0e-000000000999')
        .set(user.header)
        .expect(404);
      await t.api().get('/favorites').expect(401);
    });
  });

  describe('painel', () => {
    it('receita, liberado após entrega, a enviar, top produtos e estoque baixo', async () => {
      const seller = await t.auth.as('SELLER');
      const business = await t.factories.business({ seller: seller.seller });
      const a = await t.factories.product({
        business,
        name: 'Bolo',
        price: 10,
        quantity: 2,
      });
      const b = await t.factories.product({
        business,
        name: 'Torta',
        price: 30,
        quantity: 50,
      });
      const buyer = await t.auth.as('COMMON');
      const order = (
        status: OrderStatus,
        items: { product: typeof a; quantity: number }[],
      ) => t.factories.order({ user: buyer.user, business, status, items });
      await order(OrderStatus.DELIVERED, [{ product: a, quantity: 3 }]); // 30
      await order(OrderStatus.PAID, [{ product: b, quantity: 1 }]); // 30
      await order(OrderStatus.PENDING, [{ product: b, quantity: 5 }]); // não conta
      await t
        .api()
        .put(`/favorites/${business.id}`)
        .set(buyer.header)
        .expect(204);

      const res = await t
        .api()
        .get(`/business/${business.id}/dashboard`)
        .set(seller.header)
        .expect(200);

      expect(res.body).toMatchObject({
        periodDays: 30,
        revenue: 60,
        released: 30,
        awaitingRelease: 30,
        toShip: 1,
        averageTicket: 30,
        orders: { DELIVERED: 1, PAID: 1, PENDING: 1 },
        favorites: 1,
        lowStock: [{ name: 'Bolo', quantity: 2 }],
      });
      const body = res.body as {
        topProducts: { name: string }[];
        salesByDay: unknown[];
      };
      expect(body.topProducts[0].name).toBe('Bolo');
      expect(body.salesByDay).toHaveLength(1);
    });

    it('outro vendedor não vê o painel', async () => {
      const business = await t.factories.business();
      const other = await t.auth.as('SELLER');
      await t
        .api()
        .get(`/business/${business.id}/dashboard`)
        .set(other.header)
        .expect(403);
    });
  });
});
