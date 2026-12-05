import { pngBuffer } from '../support/images';
import { createTestApp, TestApp } from '../support/test-app';

describe('Negócios', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function category() {
    const [row] = await t.sql<{ id: string }>(
      `INSERT INTO tb_category (name) VALUES ('Doces') RETURNING id`,
    );
    return row.id;
  }

  const body = (categoryId: string, extra: Record<string, unknown> = {}) => ({
    name: 'Doceria',
    description: 'Bolos',
    categoriesId: [categoryId],
    deliveryMethods: ['POST'],
    minimumTargetAge: 18,
    maximumTargetAge: 60,
    targetGender: ['PREFER_NOT_SAY'],
    ...extra,
  });

  describe('endereço do negócio só pode ser do próprio vendedor [S12]', () => {
    it('criar com endereço de outro usuário → 403 e nada é criado', async () => {
      const seller = await t.auth.as('SELLER');
      const victim = await t.auth.as('COMMON');
      const address = await t.factories.address({ user: victim.user });

      await t
        .api()
        .post('/business')
        .set(seller.header)
        .send(body(await category(), { addressId: address.id }))
        .expect(403);

      expect(await t.sql('SELECT id FROM tb_business')).toHaveLength(0);
    });

    it('atualizar com endereço de outro usuário → 403', async () => {
      const seller = await t.auth.as('SELLER');
      const business = await t.factories.business({ seller: seller.seller });
      const victim = await t.auth.as('COMMON');
      const address = await t.factories.address({ user: victim.user });

      await t
        .api()
        .patch(`/business/${business.id}`)
        .set(seller.header)
        .send({ addressId: address.id })
        .expect(403);
    });

    it('com o próprio endereço funciona e cria site + home na mesma transação', async () => {
      const seller = await t.auth.as('SELLER');
      const address = await t.factories.address({ user: seller.user });

      const res = await t
        .api()
        .post('/business')
        .set(seller.header)
        .send(body(await category(), { addressId: address.id }))
        .expect(201);

      const created = res.body as {
        id: string;
        address: { id: string };
        site: { slug: string; index: { title: string } };
      };
      expect(created.address.id).toBe(address.id);
      expect(created.site.slug).toBe('doceria');
      expect(created.site.index.title).toBe('Home');
    });
  });

  it('documento inválido → 400', async () => {
    const seller = await t.auth.as('SELLER');
    await t
      .api()
      .post('/business')
      .set(seller.header)
      .send(body(await category(), { document: '123' }))
      .expect(400);
  });

  it('categoria inexistente → 404', async () => {
    const seller = await t.auth.as('SELLER');
    await t
      .api()
      .post('/business')
      .set(seller.header)
      .send(body('0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0999'))
      .expect(404);
  });

  it('remover apaga produtos, site e imagens do storage; antes engolia erros e respondia 200 vazio', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    await t.factories.site({ business });
    await t.factories.product({ business });
    await t
      .api()
      .patch(`/business/upload-logo/${business.id}`)
      .set(seller.header)
      .attach('logo', await pngBuffer(), 'l.png');
    expect(t.storage.objects.size).toBe(1);

    await t
      .api()
      .delete(`/business/${business.id}`)
      .set(seller.header)
      .expect(204);

    expect(await t.sql('SELECT id FROM tb_products')).toHaveLength(0);
    expect(await t.sql('SELECT id FROM tb_site')).toHaveLength(0);
    expect(t.storage.objects.size).toBe(0);
    await t
      .api()
      .delete(`/business/${business.id}`)
      .set(seller.header)
      .expect(404);
  });

  it('remover o negócio inteiro leva junto os pedidos dele (FK em cascata)', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const product = await t.factories.product({ business });
    await t.factories.order({ business, items: [{ product, quantity: 1 }] });

    await t
      .api()
      .delete(`/business/${business.id}`)
      .set(seller.header)
      .expect(204);

    expect(await t.sql('SELECT id FROM order_items')).toHaveLength(0);
  });
});
