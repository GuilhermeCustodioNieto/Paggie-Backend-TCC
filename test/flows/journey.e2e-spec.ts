import { pngBuffer } from '../support/images';
import { createTestApp, TestApp } from '../support/test-app';

/**
 * Jornada completa só pela API, como o front faz (ET.3):
 * cadastro → vendedor → negócio → aprovação → site público → compra →
 * envio com rastreio → confirmação → avaliações → painel.
 */
describe('Jornada completa', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  afterAll(() => t.close());

  const codeFrom = (html: string) => />\s*(\d{6})\s*</.exec(html)![1];

  async function signup(name: string, email: string) {
    const password = 'Senha123';
    await t.api().post('/email/validate-mail').send({ email }).expect(200);
    const code = codeFrom(String(t.mailer.lastTo(email)?.html));
    await t.api().post('/email/confirm-mail').send({ email, code }).expect(200);
    await t
      .api()
      .post('/users/signup')
      .send({ name, email, password })
      .expect(201);
    const login = await t
      .api()
      .post('/users/login')
      .send({ email, password })
      .expect(200);
    const body = login.body as { accessToken: string; user: { id: string } };
    expect(login.text).not.toMatch(/"password"/);
    return {
      id: body.user.id,
      header: { Authorization: `Bearer ${body.accessToken}` },
      email,
      password,
    };
  }

  async function relogin(u: { email: string; password: string }) {
    const login = await t
      .api()
      .post('/users/login')
      .send({ email: u.email, password: u.password })
      .expect(200);
    return {
      Authorization: `Bearer ${(login.body as { accessToken: string }).accessToken}`,
    };
  }

  const address = (header: Record<string, string>) =>
    t
      .api()
      .post('/addresses')
      .set(header)
      .send({
        street: 'Rua A',
        number: '10',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '08490000',
      })
      .expect(201)
      .then((r) => (r.body as { id: string }).id);

  it('do cadastro à avaliação', async () => {
    await t.reset();
    const admin = await t.auth.as('ADMIN');
    const [category] = await t.sql<{ id: string }>(
      `INSERT INTO tb_category (name) VALUES ('Doces') RETURNING id`,
    );

    // 1. vendedora se cadastra, vira vendedora e cria o negócio
    const ana = await signup('Ana Souza', 'ana@paggie.test');
    await t
      .api()
      .post('/sellers/upgrade')
      .set(ana.header)
      .send({ document: '52998224725' })
      .expect(200);
    const sellerHeader = await relogin(ana); // papel novo no token
    const business = (
      await t
        .api()
        .post('/business')
        .set(sellerHeader)
        .send({
          name: 'Doceria da Ana',
          description: 'Bolos caseiros',
          addressId: await address(sellerHeader),
          categoriesId: [category.id],
          deliveryMethods: ['POST'],
          minimumTargetAge: 18,
          maximumTargetAge: 60,
          targetGender: ['PREFER_NOT_SAY'],
        })
        .expect(201)
    ).body as {
      id: string;
      site: { id: string; slug: string; index: { id: string } };
    };

    // 2. edita a home e publica
    await t
      .api()
      .post(`/components/bulk/${business.site.index.id}`)
      .set(sellerHeader)
      .field(
        'components',
        JSON.stringify([
          {
            id: '0b6f3c43-4a0f-4f4b-9a0e-000000000001',
            componentName: 'TextBuilder',
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            props: { text: 'Bem-vindo' },
          },
        ]),
      )
      .expect(201);
    await t
      .api()
      .patch(`/site/${business.site.id}`)
      .set(sellerHeader)
      .send({ type: 'PAGINA_POSTADA' })
      .expect(200);

    // 3. ainda em análise: não é público. Admin aprova.
    await t.api().get(`/site/public/${business.site.slug}`).expect(404);
    await t
      .api()
      .patch(`/admin/moderation/business/${business.id}/status`)
      .set(admin.header)
      .send({ status: 'ACTIVE' })
      .expect(200);
    const site = await t
      .api()
      .get(`/site/public/${business.site.slug}`)
      .expect(200);
    expect(JSON.stringify(site.body)).toContain('Bem-vindo');
    const storefront = await t
      .api()
      .get('/business')
      .query({ search: 'doceria' })
      .expect(200);
    expect((storefront.body as { total: number }).total).toBe(1);

    // 4. produto com imagem
    const product = (
      await t
        .api()
        .post('/products')
        .set(sellerHeader)
        .field('businessId', business.id)
        .field('name', 'Bolo de cenoura')
        .field('description', 'Com cobertura')
        .field('price', '40')
        .field('quantity', '5')
        .attach('images', await pngBuffer(), 'bolo.png')
        .expect(201)
    ).body as { id: string };

    // 5. cliente compra pelo carrinho (WhatsApp/pendente) e paga
    const bia = await signup('Bia Lima', 'bia@paggie.test');
    await t
      .api()
      .post('/cart-items')
      .set(bia.header)
      .send({ productId: product.id, quantity: 2 })
      .expect(201);
    const orders = (
      await t
        .api()
        .post('/orders')
        .set(bia.header)
        .send({
          addressId: await address(bia.header),
          paymentMethod: 'TO_ARRANGE',
        })
        .expect(201)
    ).body as { orders?: { id: string }[] } | { id: string }[];
    const orderId = (Array.isArray(orders) ? orders : orders.orders!)[0].id;
    await t
      .api()
      .patch(`/orders/${orderId}`)
      .set(sellerHeader)
      .send({ status: 'PAID' })
      .expect(200);

    // 6. envio com rastreio → cliente confirma
    await t
      .api()
      .post(`/orders/${orderId}/ship`)
      .set(sellerHeader)
      .send({ trackingCode: 'AA123456789BR' })
      .expect(201);
    await t
      .api()
      .post(`/orders/${orderId}/confirm-delivery`)
      .set(bia.header)
      .expect(201);

    // 7. avaliações
    const purchases = await t
      .api()
      .get('/orders/purchases')
      .set(bia.header)
      .expect(200);
    const [purchase] = (
      purchases.body as {
        items: {
          trackingCode: string;
          items: { id: string; produto: { images: { url: string }[] } }[];
        }[];
      }
    ).items;
    expect(purchase.trackingCode).toBe('AA123456789BR');
    expect(purchase.items[0].produto.images[0].url).toMatch(/^\/api\/files\//);
    const itemId = purchase.items[0].id;
    await t
      .api()
      .post('/product-reviews')
      .set(bia.header)
      .send({ idOrderItem: itemId, rate: 5, description: 'Delicioso' })
      .expect(201);
    await t
      .api()
      .post('/business-evaluation')
      .set(bia.header)
      .send({ businessId: business.id, note: 5, description: 'Ótima loja' })
      .expect(201);

    // 8. painel da vendedora
    const dashboard = await t
      .api()
      .get(`/business/${business.id}/dashboard`)
      .set(sellerHeader)
      .expect(200);
    expect(dashboard.body).toMatchObject({
      revenue: expect.any(Number) as number,
      released: expect.any(Number) as number,
      rating: { average: 5, count: 1 },
    });
    const [stock] = await t.sql<{ q: number }>(
      'SELECT quantidade AS q FROM tb_products WHERE id = $1',
      [product.id],
    );
    expect(stock.q).toBe(3);
  });
});
