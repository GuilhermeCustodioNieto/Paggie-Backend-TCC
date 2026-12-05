import { OrderStatus } from '../../src/orders/entities/order.entity';
import { createTestApp, TestApp } from '../support/test-app';

describe('Ciclo do pedido: envio com rastreio e confirmação de entrega (B09)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function scenario(status = OrderStatus.PAID) {
    const seller = await t.auth.as('SELLER');
    const buyer = await t.auth.as('COMMON');
    const business = await t.factories.business({ seller: seller.seller });
    const product = await t.factories.product({ business, quantity: 5 });
    const order = await t.factories.order({
      user: buyer.user,
      business,
      status,
      items: [{ product, quantity: 2 }],
    });
    return { seller, buyer, order, product };
  }

  it('vendedor envia com código de rastreio; comprador confirma; fica DELIVERED', async () => {
    const { seller, buyer, order } = await scenario();

    const shipped = await t
      .api()
      .post(`/orders/${order.id}/ship`)
      .set(seller.header)
      .send({ trackingCode: 'AA123456789BR', carrier: 'Correios' })
      .expect(201);
    expect(shipped.body).toMatchObject({
      status: 'SHIPPED',
      trackingCode: 'AA123456789BR',
      carrier: 'Correios',
    });

    const delivered = await t
      .api()
      .post(`/orders/${order.id}/confirm-delivery`)
      .set(buyer.header)
      .expect(201);
    expect(delivered.body).toMatchObject({ status: 'DELIVERED' });
    expect(
      (delivered.body as { deliveredAt: string }).deliveredAt,
    ).toBeTruthy();
  });

  it('sem código de rastreio → 400; marcar SHIPPED pelo PATCH genérico → 409', async () => {
    const { seller, order } = await scenario();
    await t
      .api()
      .post(`/orders/${order.id}/ship`)
      .set(seller.header)
      .send({})
      .expect(400);
    await t
      .api()
      .patch(`/orders/${order.id}`)
      .set(seller.header)
      .send({ status: 'SHIPPED' })
      .expect(409);
  });

  it('não envia pedido ainda não pago', async () => {
    const { seller, order } = await scenario(OrderStatus.PENDING);
    await t
      .api()
      .post(`/orders/${order.id}/ship`)
      .set(seller.header)
      .send({ trackingCode: 'AA1' })
      .expect(409);
  });

  it('vendedor não confirma a entrega no lugar do comprador', async () => {
    const { seller, order } = await scenario(OrderStatus.SHIPPED);
    await t
      .api()
      .post(`/orders/${order.id}/confirm-delivery`)
      .set(seller.header)
      .expect(403);
    await t
      .api()
      .patch(`/orders/${order.id}`)
      .set(seller.header)
      .send({ status: 'DELIVERED' })
      .expect(403);
  });

  it('comprador não marca como enviado; outro comprador não confirma', async () => {
    const { buyer, order } = await scenario(OrderStatus.SHIPPED);
    await t
      .api()
      .post(`/orders/${order.id}/ship`)
      .set(buyer.header)
      .send({ trackingCode: 'AA1' })
      .expect(403);
    const other = await t.auth.as('COMMON');
    await t
      .api()
      .post(`/orders/${order.id}/confirm-delivery`)
      .set(other.header)
      .expect(403);
  });

  it('confirmar antes do envio → 409', async () => {
    const { buyer, order } = await scenario(OrderStatus.PAID);
    await t
      .api()
      .post(`/orders/${order.id}/confirm-delivery`)
      .set(buyer.header)
      .expect(409);
  });

  it('comprador cancela pedido pendente e o estoque volta; pago não', async () => {
    const pending = await scenario(OrderStatus.PENDING);
    await t
      .api()
      .post(`/orders/${pending.order.id}/cancel`)
      .set(pending.buyer.header)
      .expect(201);
    const [row] = await t.sql<{ quantity: number }>(
      'SELECT quantidade AS quantity FROM tb_products WHERE id = $1',
      [pending.product.id],
    );
    expect(row.quantity).toBe(7);

    const paid = await scenario(OrderStatus.PAID);
    await t
      .api()
      .post(`/orders/${paid.order.id}/cancel`)
      .set(paid.buyer.header)
      .expect(409);
  });
});
