import { StatusPage } from '../../src/pages/entities/StatusPage';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { createTestApp, TestApp } from '../support/test-app';

const C1 = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0c01';

describe('Cache com Redis (E1.6)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function publishedSite() {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const site = await t.factories.site({
      business,
      type: TypeSite.POSTED_PAGE,
    });
    return { seller, business, site };
  }

  const cachedKeys = async () =>
    (await t.redis!.keys('paggie:v1:*')).filter((k) => !k.includes(':gen:'));

  it('render público: a leitura popula o Redis e a segunda vem do cache', async () => {
    const { site } = await publishedSite();

    await t.api().get(`/site/public/${site.slug}`).expect(200);
    expect(
      (await cachedKeys()).some((k) => k.includes(`site:${site.id}`)),
    ).toBe(true);

    t.cache.resetStats();
    await t.api().get(`/site/public/${site.slug}`).expect(200);
    expect(t.cache.stats().hits).toBe(2); // slug → id e o render
  });

  it('salvar componentes invalida o render (o público vê a edição na hora)', async () => {
    const { site, seller } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);

    await t
      .api()
      .post(`/components/bulk/${site.index.id}`)
      .set(seller.header)
      .field(
        'components',
        JSON.stringify([
          {
            id: C1,
            componentName: 'TextBuilder',
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            props: { text: 'novo' },
          },
        ]),
      )
      .expect(201);

    const res = await t.api().get(`/site/public/${site.slug}`).expect(200);
    expect(
      (res.body as { page: { components: unknown[] } }).page.components,
    ).toHaveLength(1);
  });

  it.each([
    [
      'despublicar o site',
      (s: { id: string }, h: Record<string, string>) =>
        t.api().patch(`/site/${s.id}`).set(h).send({ type: 'RASCUNHO' }),
    ],
  ])('%s tira o site do ar mesmo com cache', async (_name, write) => {
    const { site, seller } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);

    await write(site, seller.header).expect(200);

    await t.api().get(`/site/public/${site.slug}`).expect(404);
  });

  it('trocar o slug: o antigo some, o novo responde', async () => {
    const { site, seller } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);

    await t
      .api()
      .patch(`/site/${site.id}/slug`)
      .set(seller.header)
      .send({ slug: 'novo-endereco' })
      .expect(200);

    await t.api().get(`/site/public/${site.slug}`).expect(404);
    await t.api().get('/site/public/novo-endereco').expect(200);
  });

  it('nova página aparece no menu do site já cacheado', async () => {
    const { site, seller } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);

    await t
      .api()
      .post('/pages')
      .set(seller.header)
      .send({ title: 'Sobre', siteId: site.id, status: StatusPage.VISIBLE })
      .expect(201);

    const res = await t.api().get(`/site/public/${site.slug}`).expect(200);
    expect(
      (res.body as { pages: { slug: string }[] }).pages.map((p) => p.slug),
    ).toContain('sobre');
  });

  it('editar o negócio (nome) atualiza o site cacheado', async () => {
    const { site, seller, business } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);

    await t
      .api()
      .patch(`/business/${business.id}`)
      .set(seller.header)
      .send({ name: 'Nome Novo' })
      .expect(200);

    const res = await t.api().get(`/site/public/${site.slug}`).expect(200);
    expect(
      (res.body as { site: { business: { name: string } } }).site.business.name,
    ).toBe('Nome Novo');
  });

  describe('vitrine e página do negócio', () => {
    type Listing = { items: { id: string; name: string }[] };

    it('a busca é cacheada por filtro e a segunda leitura vem do cache', async () => {
      const { business } = await publishedSite();
      const query = { search: business.name, page: 1, limit: 10 };

      await t.api().get('/business').query(query).expect(200);
      t.cache.resetStats();
      const res = await t.api().get('/business').query(query).expect(200);

      expect(t.cache.stats().hits).toBe(1);
      expect((res.body as Listing).items.map((b) => b.id)).toContain(
        business.id,
      );

      // Outro filtro é outra chave.
      t.cache.resetStats();
      await t.api().get('/business').query({ search: 'outra' }).expect(200);
      expect(t.cache.stats().hits).toBe(0);
    });

    it('editar o negócio invalida a vitrine e a página do negócio', async () => {
      const { business, seller } = await publishedSite();
      await t.api().get('/business').expect(200);
      await t.api().get(`/business/${business.id}`).expect(200);

      await t
        .api()
        .patch(`/business/${business.id}`)
        .set(seller.header)
        .send({ name: 'Loja Renomeada' })
        .expect(200);

      const list = await t.api().get('/business').expect(200);
      expect(
        (list.body as Listing).items.find((b) => b.id === business.id)?.name,
      ).toBe('Loja Renomeada');
      const page = await t.api().get(`/business/${business.id}`).expect(200);
      expect((page.body as { name: string }).name).toBe('Loja Renomeada');
    });
  });

  describe('produtos', () => {
    it('compra baixa o estoque e a listagem cacheada do negócio reflete', async () => {
      const buyer = await t.auth.as('COMMON');
      const business = await t.factories.business();
      const product = await t.factories.product({ business, quantity: 5 });
      const list = async () =>
        (
          (
            await t
              .api()
              .get('/products')
              .query({ businessId: business.id })
              .expect(200)
          ).body as { items: { quantity: number }[] }
        ).items[0].quantity;
      expect(await list()).toBe(5);

      await t.factories.cartItem({ user: buyer.user, product, quantity: 2 });
      const address = await t.factories.address({ user: buyer.user });
      await t
        .api()
        .post('/orders')
        .set(buyer.header)
        .send({ addressId: address.id, paymentMethod: 'TO_ARRANGE' })
        .expect(201);

      expect(await list()).toBe(3);
    });

    it('editar produto invalida detalhe e listagem', async () => {
      const seller = await t.auth.as('SELLER');
      const business = await t.factories.business({ seller: seller.seller });
      const product = await t.factories.product({ business });
      await t.api().get(`/products/${product.id}`).expect(200);
      await t
        .api()
        .get('/products')
        .query({ businessId: business.id })
        .expect(200);

      await t
        .api()
        .patch(`/products/${product.id}`)
        .set(seller.header)
        .send({ price: 99.9 })
        .expect(200);

      const detail = await t.api().get(`/products/${product.id}`).expect(200);
      expect((detail.body as { price: number }).price).toBe(99.9);
      const list = await t
        .api()
        .get('/products')
        .query({ businessId: business.id })
        .expect(200);
      expect((list.body as { items: { price: number }[] }).items[0].price).toBe(
        99.9,
      );
    });
  });

  it('categorias e planos: cache longo, invalidado pelo admin', async () => {
    const admin = await t.auth.as('ADMIN');
    const before = (
      (await t.api().get('/category').expect(200)).body as unknown[]
    ).length;

    await t
      .api()
      .post('/category')
      .set(admin.header)
      .send({ name: 'Nova Categoria' })
      .expect(201);

    expect(
      ((await t.api().get('/category').expect(200)).body as unknown[]).length,
    ).toBe(before + 1);
    await t
      .api()
      .post('/category')
      .set(admin.header)
      .send({ name: 'Nova Categoria' })
      .expect(409);
  });

  it('lista pública de planos não expõe vendedores', async () => {
    const res = await t.api().get('/plans').expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/sellers/);
  });

  it('depoimento criado pelo admin é gravado e aparece na lista (antes nunca era salvo)', async () => {
    const admin = await t.auth.as('ADMIN');
    await t.api().get('/paggie-reviews').expect(200);
    await t
      .api()
      .post('/paggie-reviews')
      .set(admin.header)
      .send({ text: 'Ótimo', reviewerName: 'Ana', reviewerJob: 'Doceira' })
      .expect(201);
    const res = await t.api().get('/paggie-reviews').expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({ reviewerName: 'Ana' }),
    ]);
  });

  it('rate limit conta no Redis (vale entre instâncias da API)', async () => {
    const previous = process.env.THROTTLE_ENABLED;
    process.env.THROTTLE_ENABLED = 'true';
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 7; i++) {
        const res = await t
          .api()
          .post('/users/login')
          .send({ email: 'x@y.z', password: 'errada' });
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 5)).not.toContain(429);
      expect(statuses.at(-1)).toBe(429);
      expect(await t.redis!.keys('paggie:v1:throttle:*')).not.toHaveLength(0);
    } finally {
      process.env.THROTTLE_ENABLED = previous;
    }
  });

  it('nada de dado pessoal ou token no Redis', async () => {
    const { site } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}`).expect(200);
    await t.auth.as('COMMON');
    for (const key of await cachedKeys()) {
      const value = (await t.redis!.get(key)) ?? '';
      expect(value).not.toMatch(/password|accessToken|refreshToken|"email"/);
    }
  });
});

describe('Redis fora do ar (E1.6 — degradação)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp({ redis: 'down' })));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('a API continua servindo do banco, sem 500 e sem esperar timeout', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const site = await t.factories.site({
      business,
      type: TypeSite.POSTED_PAGE,
    });

    const started = Date.now();
    await t.api().get(`/site/public/${site.slug}`).expect(200);
    await t.api().get('/category').expect(200);
    await t
      .api()
      .patch(`/site/${site.id}`)
      .set(seller.header)
      .send({ type: 'RASCUNHO' })
      .expect(200);
    await t.api().get(`/site/public/${site.slug}`).expect(404);
    expect(Date.now() - started).toBeLessThan(3000);
  });

  it('health mostra "degraded" com o Redis fora', async () => {
    const res = await t.api().get('/health').expect(200);
    expect(res.body).toMatchObject({
      status: 'degraded',
      redis: 'down',
      database: 'up',
    });
  });

  it('rate limit continua funcionando (contagem em memória)', async () => {
    const previous = process.env.THROTTLE_ENABLED;
    process.env.THROTTLE_ENABLED = 'true';
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 7; i++) {
        statuses.push(
          (
            await t
              .api()
              .post('/users/login')
              .send({ email: 'x@y.z', password: 'errada' })
          ).status,
        );
      }
      expect(statuses).toContain(429);
    } finally {
      process.env.THROTTLE_ENABLED = previous;
    }
  });
});
