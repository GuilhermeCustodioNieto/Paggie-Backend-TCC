import { OrderStatus } from '../../src/orders/entities/order.entity';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

describe('Avaliações só de compras entregues (P3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function purchase(status: OrderStatus) {
    const buyer = await t.auth.as('COMMON');
    const business = await t.factories.business({ status: Status.ACTIVE });
    await t.factories.site({ business, type: TypeSite.POSTED_PAGE });
    const product = await t.factories.product({ business });
    const order = await t.factories.order({
      user: buyer.user,
      business,
      status,
      items: [{ product, quantity: 1 }],
    });
    return { buyer, business, product, item: order.items[0] };
  }

  describe('produto', () => {
    it('avalia item de pedido entregue; aparece na lista pública com média e só o 1º nome', async () => {
      const { buyer, product, item } = await purchase(OrderStatus.DELIVERED);

      await t
        .api()
        .post('/product-reviews')
        .set(buyer.header)
        .send({ idOrderItem: item.id, rate: 4, description: 'Muito bom' })
        .expect(201);

      const res = await t
        .api()
        .get('/product-reviews')
        .query({ productId: product.id })
        .expect(200);
      const body = res.body as {
        items: { author: string; rate: number }[];
        average: number;
      };
      expect(body.average).toBe(4);
      expect(body.items[0].rate).toBe(4);
      expect(body.items[0].author).not.toContain(' ');
      expect(JSON.stringify(body)).not.toMatch(/email|password/);
    });

    it('pedido não entregue → 409; segunda avaliação do mesmo item → 409; nota fora de 1..5 → 400', async () => {
      const shipped = await purchase(OrderStatus.SHIPPED);
      await t
        .api()
        .post('/product-reviews')
        .set(shipped.buyer.header)
        .send({
          idOrderItem: shipped.item.id,
          rate: 5,
          description: 'Ainda não chegou',
        })
        .expect(409);

      const done = await purchase(OrderStatus.DELIVERED);
      const send = (rate: number) =>
        t
          .api()
          .post('/product-reviews')
          .set(done.buyer.header)
          .send({ idOrderItem: done.item.id, rate, description: 'Bom demais' });
      await send(9).expect(400);
      await send(5).expect(201);
      await send(5).expect(409);
    });

    it('quem não comprou não avalia o item', async () => {
      const { item } = await purchase(OrderStatus.DELIVERED);
      const other = await t.auth.as('COMMON');
      await t
        .api()
        .post('/product-reviews')
        .set(other.header)
        .send({ idOrderItem: item.id, rate: 5, description: 'Bom demais' })
        .expect(403);
    });

    it('lista exige o produto (antes devolvia todas as avaliações do sistema)', async () => {
      await t.api().get('/product-reviews').expect(400);
    });
  });

  describe('loja', () => {
    it('cliente com pedido entregue avalia uma vez; a nota entra na vitrine', async () => {
      const { buyer, business } = await purchase(OrderStatus.DELIVERED);
      const send = () =>
        t
          .api()
          .post('/business-evaluation')
          .set(buyer.header)
          .send({ businessId: business.id, note: 5, description: 'Excelente' });

      await send().expect(201);
      await send().expect(409);

      const page = await t.api().get('/business').expect(200);
      expect(
        (page.body as { items: { rating: unknown }[] }).items[0].rating,
      ).toEqual({ average: 5, count: 1 });
      const list = await t
        .api()
        .get('/business-evaluation')
        .query({ businessId: business.id })
        .expect(200);
      expect(JSON.stringify(list.body)).not.toMatch(/email|valuer/);
    });

    it('sem compra entregue → 403', async () => {
      const { buyer, business } = await purchase(OrderStatus.PAID);
      await t
        .api()
        .post('/business-evaluation')
        .set(buyer.header)
        .send({ businessId: business.id, note: 5, description: 'Excelente' })
        .expect(403);
    });
  });
});
