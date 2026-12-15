import { randomUUID } from 'node:crypto';
import { createTestApp, TestApp } from '../support/test-app';

/** POST /freight/calculate — rota pública usada pelo carrinho. */
describe('Frete', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('sem login calcula preço e prazo; mais peso não sai mais barato', async () => {
    const light = await t.factories.product({ weight: 0.2 });
    const heavy = await t.factories.product({ weight: 8 });

    const one = await t
      .api()
      .post('/freight/calculate')
      .send({ cep: '01001000', productIds: [light.id] })
      .expect(201);
    const body = one.body as {
      cep: string;
      price: number;
      currency: string;
      estimatedDeliveryDays: number;
      items: { id: string; quantity: number }[];
    };
    expect(body).toMatchObject({ cep: '01001000', currency: 'BRL' });
    expect(body.price).toBeGreaterThan(0);
    expect(body.estimatedDeliveryDays).toBeGreaterThan(0);
    expect(body.items).toEqual([
      expect.objectContaining({ id: light.id, quantity: 1 }),
    ]);

    const more = await t
      .api()
      .post('/freight/calculate')
      .send({
        cep: '01001000',
        productIds: [light.id, heavy.id],
        quantities: [1, 3],
      })
      .expect(201);
    expect((more.body as { price: number }).price).toBeGreaterThanOrEqual(
      body.price,
    );
  });

  it('CEP inválido, lista vazia ou id malformado → 400; produto inexistente → 404', async () => {
    const product = await t.factories.product();
    const post = (body: object) =>
      t.api().post('/freight/calculate').send(body);

    await post({ cep: '0100-100', productIds: [product.id] }).expect(400);
    await post({ cep: '01001000', productIds: [] }).expect(400);
    await post({ cep: '01001000', productIds: ['abc'] }).expect(400);
    await post({
      cep: '01001000',
      productIds: [product.id],
      quantities: [0],
    }).expect(400);
    await post({ cep: '01001000', productIds: [randomUUID()] }).expect(404);
  });
});
