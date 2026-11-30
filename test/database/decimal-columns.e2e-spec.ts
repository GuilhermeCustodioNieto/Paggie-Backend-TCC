import { Order } from '../../src/orders/entities/order.entity';
import { createTestApp, TestApp } from '../support/test-app';

/**
 * O driver `pg` devolve `decimal` como string. Valores monetários precisam
 * continuar saindo da API como número (como era com SQL Server).
 */
describe('Colunas decimais saem como número', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(() => t.reset());

  afterAll(() => t.close());

  it('GET /plans → price numérico', async () => {
    const res = await t.api().get('/plans').expect(200);

    for (const plan of res.body as { price: unknown }[]) {
      expect(typeof plan.price).toBe('number');
    }
  });

  it('produto e pedido lidos do banco têm valores numéricos', async () => {
    const product = await t.factories.product({ price: 19.9 });
    const order = await t.factories.order({
      items: [{ product, quantity: 2 }],
    });

    const res = await t.api().get(`/products/${product.id}`).expect(200);
    expect((res.body as { price: unknown }).price).toBe(19.9);

    const saved = await t.dataSource
      .getRepository(Order)
      .findOneOrFail({ where: { id: order.id }, relations: ['items'] });
    expect(saved.totalAmount).toBe(39.8);
    expect(saved.items[0].precoUnitario).toBe(19.9);
  });
});
