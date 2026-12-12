import {
  OrderStatus,
  PaymentMethod,
} from '../../src/orders/entities/order.entity';
import { createTestApp, TestApp } from '../support/test-app';
import { Session } from '../support/auth';

interface CheckoutBody {
  orders: {
    id: string;
    status: OrderStatus;
    freight: number;
    totalAmount: number;
    business: { id: string };
    items: { quantidade: number }[];
  }[];
  contacts: { orderId: string; whatsappUrl: string | null }[];
}

describe('Checkout (E1.2)', () => {
  let t: TestApp;
  let buyer: Session;
  let addressId: string;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(async () => {
    await t.reset();
    buyer = await t.auth.as('COMMON');
    addressId = (
      await t.factories.address({ user: buyer.user, zipCode: '01001-000' })
    ).id;
  });
  afterAll(() => t.close());

  const checkout = (paymentMethod = PaymentMethod.TO_ARRANGE) =>
    t
      .api()
      .post('/orders')
      .set(buyer.header)
      .send({ addressId, paymentMethod });

  const stock = async (productId: string) =>
    Number(
      (
        await t.sql<{ q: number }>(
          'SELECT quantidade AS q FROM tb_products WHERE id = $1',
          [productId],
        )
      )[0].q,
    );

  it('carrinho com dois vendedores vira dois pedidos, um por negócio [B05]', async () => {
    const lojaA = await t.factories.business();
    const lojaB = await t.factories.business();
    const bolo = await t.factories.product({
      business: lojaA,
      price: 10,
      weight: 1,
    });
    const vela = await t.factories.product({
      business: lojaB,
      price: 5,
      weight: 0,
    });
    await t.factories.cartItem({
      user: buyer.user,
      product: bolo,
      quantity: 2,
    });
    await t.factories.cartItem({
      user: buyer.user,
      product: vela,
      quantity: 1,
    });

    const res = await checkout().expect(201);
    const body = res.body as CheckoutBody;

    expect(body.orders).toHaveLength(2);
    const byBusiness = Object.fromEntries(
      body.orders.map((o) => [o.business.id, o]),
    );
    expect(byBusiness[lojaA.id]).toMatchObject({
      status: 'PENDING',
      totalAmount: expect.any(Number) as number,
    });
    expect(byBusiness[lojaB.id].items).toHaveLength(1);
  });

  it('frete calculado no servidor com as medidas do produto [B07/S15]', async () => {
    const product = await t.factories.product({
      price: 10,
      weight: 2,
      height: 10,
      width: 20,
    });
    await t.factories.cartItem({ user: buyer.user, product, quantity: 1 });

    const [order] = ((await checkout().expect(201)).body as CheckoutBody)
      .orders;

    expect(order.freight).toBe(22.04); // 12 + 2 kg × 5 + 200 cm² × 0,0002
    expect(order.totalAmount).toBe(32.04);
  });

  it('baixa o estoque e esvazia o carrinho [B06]', async () => {
    const product = await t.factories.product({ quantity: 5 });
    await t.factories.cartItem({ user: buyer.user, product, quantity: 3 });

    await checkout().expect(201);

    expect(await stock(product.id)).toBe(2);
    const items = await t.sql(
      'SELECT ci.id FROM tb_cart_items ci JOIN tb_carts c ON c.id = ci.cart_id WHERE c."userId" = $1',
      [buyer.user.id],
    );
    expect(items).toHaveLength(0);
  });

  it('sem estoque suficiente → 409 e nada muda', async () => {
    const product = await t.factories.product({ quantity: 1 });
    await t.factories.cartItem({ user: buyer.user, product, quantity: 2 });

    const res = await checkout().expect(409);

    expect((res.body as { message: string }).message).toContain(
      'Estoque insuficiente',
    );
    expect(await stock(product.id)).toBe(1);
    expect(await t.sql('SELECT id FROM tb_orders')).toHaveLength(0);
  });

  it('compras simultâneas do último item: só uma passa', async () => {
    const product = await t.factories.product({ quantity: 1 });
    const other = await t.auth.as('COMMON');
    const otherAddress = await t.factories.address({ user: other.user });
    await t.factories.cartItem({ user: buyer.user, product, quantity: 1 });
    await t.factories.cartItem({ user: other.user, product, quantity: 1 });

    const results = await Promise.all([
      checkout(),
      t.api().post('/orders').set(other.header).send({
        addressId: otherAddress.id,
        paymentMethod: PaymentMethod.TO_ARRANGE,
      }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stock(product.id)).toBe(0);
  });

  it('a combinar: devolve o link do WhatsApp de cada vendedor', async () => {
    const { seller } = await t.factories.seller();
    await t.dataSource.query(
      'UPDATE tb_users SET phone = $1 WHERE id = (SELECT user_id FROM tb_sellers WHERE id = $2)',
      ['(11) 98765-4321', seller.id],
    );
    const product = await t.factories.product({
      business: await t.factories.business({ seller }),
    });
    await t.factories.cartItem({ user: buyer.user, product });

    const body = (await checkout().expect(201)).body as CheckoutBody;

    expect(body.contacts[0].whatsappUrl).toMatch(
      /^https:\/\/wa\.me\/5511987654321\?text=/,
    );
  });

  it('Mercado Pago: sem link de WhatsApp', async () => {
    await t.factories.cartItem({ user: buyer.user });

    const body = (await checkout(PaymentMethod.MERCADO_PAGO).expect(201))
      .body as CheckoutBody;

    expect(body.contacts[0].whatsappUrl).toBeNull();
  });

  it('carrinho vazio → 400', async () => {
    await checkout().expect(400);
  });

  it('forma de pagamento fora do checkout (PIX direto) → 400', async () => {
    await t.factories.cartItem({ user: buyer.user });
    await t
      .api()
      .post('/orders')
      .set(buyer.header)
      .send({ addressId, paymentMethod: 'PIX' })
      .expect(400);
  });

  it('endereço de outra pessoa → 404', async () => {
    const other = await t.auth.as('COMMON');
    const foreign = await t.factories.address({ user: other.user });
    await t.factories.cartItem({ user: buyer.user });

    await t
      .api()
      .post('/orders')
      .set(buyer.header)
      .send({ addressId: foreign.id, paymentMethod: PaymentMethod.TO_ARRANGE })
      .expect(404);
  });

  it('sem token → 401', async () => {
    await t
      .api()
      .post('/orders')
      .send({ addressId, paymentMethod: PaymentMethod.TO_ARRANGE })
      .expect(401);
  });

  describe('ciclo de vida', () => {
    it('vendedor confirma, envia e cancelamento devolve estoque', async () => {
      const seller = await t.auth.as('SELLER');
      const business = await t.factories.business({ seller: seller.seller });
      const product = await t.factories.product({ business, quantity: 4 });
      await t.factories.cartItem({ user: buyer.user, product, quantity: 2 });
      const [order] = ((await checkout().expect(201)).body as CheckoutBody)
        .orders;
      expect(await stock(product.id)).toBe(2);

      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(seller.header)
        .send({ status: 'SHIPPED' })
        .expect(409);
      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(seller.header)
        .send({ status: 'CANCELLED' })
        .expect(200);

      expect(await stock(product.id)).toBe(4);
      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(seller.header)
        .send({ status: 'PAID' })
        .expect(409);
    });

    it('comprador não muda status do pedido [S15]', async () => {
      const order = await t.factories.order({ user: buyer.user });
      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(buyer.header)
        .send({ status: 'PAID' })
        .expect(403);
    });
  });

  it('histórico de compras lista só os pedidos do usuário [F05]', async () => {
    await t.factories.order({ user: buyer.user });
    await t.factories.order();

    const res = await t
      .api()
      .get('/orders/purchases')
      .set(buyer.header)
      .expect(200);

    expect((res.body as { items: unknown[] }).items).toHaveLength(1);
    expect(res.body).toMatchObject({ total: 1, page: 1 });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('compras e pedidos são paginados no servidor [E1.6]', async () => {
    for (let i = 0; i < 3; i++) await t.factories.order({ user: buyer.user });

    const first = await t
      .api()
      .get('/orders/purchases')
      .query({ page: 1, limit: 2 })
      .set(buyer.header)
      .expect(200);
    expect(first.body).toMatchObject({ total: 3, totalPages: 2, limit: 2 });
    expect((first.body as { items: unknown[] }).items).toHaveLength(2);

    const second = await t
      .api()
      .get('/orders')
      .query({ page: 2, limit: 2 })
      .set(buyer.header)
      .expect(200);
    expect((second.body as { items: unknown[] }).items).toHaveLength(1);

    await t
      .api()
      .get('/orders')
      .query({ limit: 1000 })
      .set(buyer.header)
      .expect(400);
  });

  it('resumo de vendas (ADMIN): conta e soma só pedidos pagos, no banco', async () => {
    const paid = await t.factories.order({ status: OrderStatus.PAID });
    const delivered = await t.factories.order({
      status: OrderStatus.DELIVERED,
    });
    await t.factories.order({ status: OrderStatus.PENDING });
    await t.factories.order({ status: OrderStatus.CANCELLED });

    await t.api().get('/orders/stats/summary').set(buyer.header).expect(403);
    const admin = await t.auth.as('ADMIN');
    const res = await t
      .api()
      .get('/orders/stats/summary')
      .set(admin.header)
      .expect(200);

    expect(res.body).toEqual({
      salesCount: 2,
      totalTransacted: Number(paid.totalAmount) + Number(delivered.totalAmount),
      ordersCount: 4,
    });
  });
});
