import {
  OrderStatus,
  PaymentMethod,
} from '../../src/orders/entities/order.entity';
import { signWebhook } from '../../src/payments/webhook-signature';
import { testEnv } from '../setup/env';
import { Session } from '../support/auth';
import { createTestApp, TestApp } from '../support/test-app';

describe('Pagamento pelo Mercado Pago (E1.2)', () => {
  let t: TestApp;
  let buyer: Session;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(async () => {
    await t.reset();
    buyer = await t.auth.as('COMMON');
  });
  afterAll(() => t.close());

  const mpOrder = (
    overrides: Parameters<TestApp['factories']['order']>[0] = {},
  ) =>
    t.factories.order({
      user: buyer.user,
      paymentMethod: PaymentMethod.MERCADO_PAGO,
      ...overrides,
    });

  const openCheckout = async (orderIds: string[]) =>
    (
      await t
        .api()
        .post('/payments/checkout')
        .set(buyer.header)
        .send({ orderIds })
        .expect(201)
    ).body as { checkoutId: string; initPoint: string };

  const notify = (dataId: string, signature?: string) =>
    t
      .api()
      .post(`/payments/webhook?data.id=${dataId}&type=payment`)
      .set('x-request-id', 'req-1')
      .set(
        'x-signature',
        signature ?? signWebhook(testEnv.MP_WEBHOOK_SECRET, dataId, 'req-1'),
      )
      .send({ type: 'payment', data: { id: dataId } });

  const orderStatus = async (id: string) =>
    (
      await t.sql<{ status: string }>(
        'SELECT status FROM tb_orders WHERE id = $1',
        [id],
      )
    )[0].status;

  it('abre o Checkout Pro com os valores do pedido e devolve o initPoint', async () => {
    const order = await mpOrder();

    const session = await openCheckout([order.id]);

    expect(session.initPoint).toMatch(/^https:\/\/mp\.test\//);
    const preference = t.payments.lastPreference()!;
    expect(preference.externalReference).toBe(session.checkoutId);
    expect(
      preference.items.reduce((a, i) => a + i.unitPrice * i.quantity, 0),
    ).toBeCloseTo(Number(order.totalAmount), 2);
    expect(preference.backUrls.success).toContain('/checkout/sucesso');
  });

  it('webhook aprovado marca os pedidos como PAID (idempotente)', async () => {
    const order = await mpOrder();
    const session = await openCheckout([order.id]);
    const payment = t.payments.pay({
      status: 'approved',
      externalReference: session.checkoutId,
      amount: Number(order.totalAmount),
    });

    await notify(payment.id).expect(200);
    await notify(payment.id).expect(200);

    expect(await orderStatus(order.id)).toBe(OrderStatus.PAID);
    const status = await t
      .api()
      .get(`/payments/checkout/${session.checkoutId}`)
      .set(buyer.header)
      .expect(200);
    expect(status.body).toMatchObject({ status: 'APPROVED' });
  });

  it('valor divergente não confirma o pedido', async () => {
    const order = await mpOrder();
    const session = await openCheckout([order.id]);
    const payment = t.payments.pay({
      status: 'approved',
      externalReference: session.checkoutId,
      amount: 0.5,
    });

    await notify(payment.id).expect(200);

    expect(await orderStatus(order.id)).toBe(OrderStatus.PENDING);
  });

  it('estorno cancela o pedido e devolve o estoque', async () => {
    const product = await t.factories.product({ quantity: 3 });
    const order = await mpOrder({
      business: undefined,
      items: [{ product, quantity: 1 }],
    });
    await t.dataSource.query(
      'UPDATE tb_products SET quantidade = 2 WHERE id = $1',
      [product.id],
    );
    const session = await openCheckout([order.id]);
    const total = Number(order.totalAmount);
    await notify(
      t.payments.pay({
        id: '777',
        status: 'approved',
        externalReference: session.checkoutId,
        amount: total,
      }).id,
    );
    t.payments.pay({
      id: '777',
      status: 'refunded',
      externalReference: session.checkoutId,
      amount: total,
    });

    await notify('777').expect(200);

    expect(await orderStatus(order.id)).toBe(OrderStatus.CANCELLED);
    const [{ q }] = await t.sql<{ q: number }>(
      'SELECT quantidade AS q FROM tb_products WHERE id = $1',
      [product.id],
    );
    expect(q).toBe(3);
  });

  it('webhook sem assinatura válida → 401 e nada muda', async () => {
    const order = await mpOrder();
    const session = await openCheckout([order.id]);
    const payment = t.payments.pay({
      status: 'approved',
      externalReference: session.checkoutId,
      amount: Number(order.totalAmount),
    });

    await notify(
      payment.id,
      signWebhook('segredo-errado', payment.id, 'req-1'),
    ).expect(401);
    await t
      .api()
      .post('/payments/webhook')
      .send({ type: 'payment', data: { id: payment.id } })
      .expect(401);

    expect(await orderStatus(order.id)).toBe(OrderStatus.PENDING);
  });

  it('não paga pedido de outra pessoa (404), já pago ou combinado pelo WhatsApp (409)', async () => {
    const foreign = await t.factories.order({
      paymentMethod: PaymentMethod.MERCADO_PAGO,
    });
    const paid = await mpOrder({ status: OrderStatus.PAID });
    const whatsapp = await t.factories.order({
      user: buyer.user,
      paymentMethod: PaymentMethod.TO_ARRANGE,
    });

    for (const [id, status] of [
      [foreign.id, 404],
      [paid.id, 409],
      [whatsapp.id, 409],
    ] as const) {
      await t
        .api()
        .post('/payments/checkout')
        .set(buyer.header)
        .send({ orderIds: [id] })
        .expect(status);
    }
  });

  it('sem Mercado Pago configurado → 503 (o checkout segue pelo WhatsApp)', async () => {
    t.payments.enabled = false;
    const order = await mpOrder();
    await t
      .api()
      .post('/payments/checkout')
      .set(buyer.header)
      .send({ orderIds: [order.id] })
      .expect(503);
  });

  it('GET /payments/config é público e diz se o Mercado Pago está ativo', async () => {
    const on = await t.api().get('/payments/config').expect(200);
    expect(on.body).toMatchObject({ mercadoPago: true });
    t.payments.enabled = false;
    const off = await t.api().get('/payments/config').expect(200);
    expect(off.body).toEqual({ mercadoPago: false, publicKey: null });
  });

  it('status do checkout de outra pessoa → 404', async () => {
    const order = await mpOrder();
    const session = await openCheckout([order.id]);
    const other = await t.auth.as('COMMON');
    await t
      .api()
      .get(`/payments/checkout/${session.checkoutId}`)
      .set(other.header)
      .expect(404);
  });
});
