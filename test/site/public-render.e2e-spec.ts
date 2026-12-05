import { StatusPage } from '../../src/pages/entities/StatusPage';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

interface PublicPageBody {
  site: { slug: string; url: string; business: { name: string } };
  page: {
    title: string;
    slug: string;
    isIndex: boolean;
    components: { id: string }[];
  };
  pages: { slug: string }[];
}

describe('Site público por slug (E1.3/E2.1)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function publishedSite() {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({
      seller: seller.seller,
      name: 'Café da Maria',
    });
    const site = await t.factories.site({
      business,
      type: TypeSite.POSTED_PAGE,
    });
    const contato = await t.factories.page({
      site,
      title: 'Contato',
      slug: 'contato',
      status: StatusPage.SKETCH,
    });
    const oculta = await t.factories.page({
      site,
      title: 'Oculta',
      slug: 'oculta',
      status: StatusPage.NOT_VISIBLE,
    });
    await t.dataSource.query(
      `INSERT INTO component (id, "componentName", x, y, width, height, "pageId", props) VALUES ($1, 'TextBuilder', 0, 0, '100', '20', $2, '{"text":"Olá"}')`,
      ['0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f00aa', site.index.id],
    );
    return { seller, business, site, contato, oculta };
  }

  it('renderiza a home com componentes, menu e dados do negócio', async () => {
    const { site } = await publishedSite();

    const res = await t.api().get(`/site/public/${site.slug}`).expect(200);
    const body = res.body as PublicPageBody;

    expect(body.page).toMatchObject({ title: 'Home', isIndex: true });
    expect(body.page.components).toHaveLength(1);
    expect(body.site.url).toBe(`http://localhost:3000/${site.slug}`);
    expect(body.pages.map((p) => p.slug).sort()).toEqual(['contato', 'home']);
    expect(JSON.stringify(body)).not.toMatch(/password|email|document/);
  });

  it('renderiza página interna pelo slug (antes quebrava pedindo a relação "sections") [B03]', async () => {
    const { site } = await publishedSite();

    const res = await t
      .api()
      .get(`/site/public/${site.slug}/contato`)
      .expect(200);

    expect((res.body as PublicPageBody).page).toMatchObject({
      title: 'Contato',
      isIndex: false,
    });
  });

  it('página oculta ou inexistente → 404', async () => {
    const { site } = await publishedSite();
    await t.api().get(`/site/public/${site.slug}/oculta`).expect(404);
    await t.api().get(`/site/public/${site.slug}/nao-existe`).expect(404);
  });

  it.each([
    ['rascunho', { type: TypeSite.SKETCH }],
    ['template', { type: TypeSite.TEMPLATE }],
  ])('site em %s não é público', async (_case, change) => {
    const { site } = await publishedSite();
    await t.dataSource.query('UPDATE tb_site SET type = $1 WHERE id = $2', [
      change.type,
      site.id,
    ]);
    await t.api().get(`/site/public/${site.slug}`).expect(404);
  });

  it('negócio bloqueado tira o site do ar', async () => {
    const { site, business } = await publishedSite();
    await t.dataSource.query(
      'UPDATE tb_business SET status = $1 WHERE id = $2',
      [Status.BLOCKED, business.id],
    );
    await t.api().get(`/site/public/${site.slug}`).expect(404);
  });

  it('criar negócio gera slug único a partir do nome, sem host gravado [B04]', async () => {
    const seller = await t.auth.as('SELLER');
    const [category] = await t.sql<{ id: string }>(
      `INSERT INTO tb_category (name) VALUES ('Café') RETURNING id`,
    );
    const body = {
      name: 'Café da Maria',
      categoriesId: [category.id],
      description: 'x',
      deliveryMethods: ['POST'],
      minimumTargetAge: 18,
      maximumTargetAge: 60,
      targetGender: ['PREFER_NOT_SAY'],
    };
    const first = await t.api().post('/business').set(seller.header).send(body);
    expect(first.status).toBe(201);
    const second = await t
      .api()
      .post('/business')
      .set(seller.header)
      .send(body);
    expect(second.status).toBe(201);

    const slugs = (
      await t.sql<{ slug: string }>('SELECT slug FROM tb_site ORDER BY slug')
    ).map((r) => r.slug);
    expect(slugs).toEqual(['cafe-da-maria', 'cafe-da-maria-2']);
  });

  describe('troca de endereço (E2.1)', () => {
    it('dono troca; formato, reservado e repetido são recusados', async () => {
      const { site, seller } = await publishedSite();
      const other = await t.factories.site({ slug: 'ocupado' } as never);
      void other;

      const patch = (slug: string) =>
        t
          .api()
          .patch(`/site/${site.id}/slug`)
          .set(seller.header)
          .send({ slug });

      await patch('Com Espaço').expect(400);
      await patch('login').expect(400);
      await patch('ocupado').expect(409);
      const ok = await patch('cafe-maria').expect(200);
      expect((ok.body as { url: string }).url).toBe(
        'http://localhost:3000/cafe-maria',
      );
      await t.api().get('/site/public/cafe-maria').expect(200);
    });

    it('outro vendedor não troca o slug (403)', async () => {
      const { site } = await publishedSite();
      const intruder = await t.auth.as('SELLER');
      await t
        .api()
        .patch(`/site/${site.id}/slug`)
        .set(intruder.header)
        .send({ slug: 'meu' })
        .expect(403);
    });

    it('consulta de disponibilidade', async () => {
      const { seller, site } = await publishedSite();
      const check = async (slug: string) =>
        (
          await t
            .api()
            .get(`/site/slug-available/${slug}`)
            .set(seller.header)
            .expect(200)
        ).body as { available: boolean };
      expect((await check(site.slug)).available).toBe(false);
      expect((await check('home')).available).toBe(false);
      expect((await check('livre-123')).available).toBe(true);
    });
  });

  it('lista de sites publicados para o sitemap', async () => {
    const { site } = await publishedSite();
    await t.factories.site(); // rascunho

    const res = await t.api().get('/site/public/published').expect(200);

    expect(res.body).toEqual([
      {
        slug: site.slug,
        url: `http://localhost:3000/${site.slug}`,
        pages: ['contato'],
      },
    ]);
  });

  it('listagem de sites é só para ADMIN e não traz conteúdo', async () => {
    await publishedSite();
    const admin = await t.auth.as('ADMIN');
    await t.api().get('/site').expect(401);
    const res = await t.api().get('/site').set(admin.header).expect(200);
    expect((res.body as { total: number }).total).toBe(1);
    expect(JSON.stringify(res.body)).not.toMatch(/components/);
  });
});
