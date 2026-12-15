import { BusinessEvaluation } from '../../src/business-evaluation/entities/business-evaluation.entity';
import { BusinessReport } from '../../src/business-report/entities/business-report.entity';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { Session } from '../support/auth';
import { createTestApp, TestApp } from '../support/test-app';

interface Page<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}
interface AdminRow {
  id: string;
  name: string;
  status: Status;
  description: string;
  deliveryMethods: string[];
  categories: { name: string }[];
  address: { city: string } | null;
  seller: { user: { name: string } };
  reviewsCount: number;
  reportsCount: number;
}

/** Painel de negócios e de sites do admin, paginado no banco [E1.6]. */
describe('Negócios e sites no painel do admin (E1.6)', () => {
  let t: TestApp;
  let admin: Session;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(async () => {
    await t.reset();
    admin = await t.auth.as('ADMIN');
  });
  afterAll(() => t.close());

  const get = <T>(path: string, query: Record<string, unknown> = {}) =>
    t
      .api()
      .get(path)
      .query(query)
      .set(admin.header)
      .expect(200)
      .then((r) => r.body as T);

  it('admin/list traz os dados do painel, contadores e busca por nome', async () => {
    const seller = await t.factories.seller();
    const address = await t.factories.address({
      user: seller.entity,
      city: 'Recife',
    });
    const [cat] = await t.sql<{ id: string }>(
      "INSERT INTO tb_category (name) VALUES ('Doces') RETURNING id",
    );
    const doceria = await t.factories.business({
      name: 'Doceria da Ana',
      seller: seller.seller,
      address,
      categories: [{ id: cat.id }],
    });
    await t.factories.business({ name: 'Oficina' });
    const author = (await t.factories.user()).entity;
    await t.dataSource.getRepository(BusinessReport).save({
      author,
      business: doceria,
      description: 'spam',
      date: new Date(),
    });
    await t.dataSource.getRepository(BusinessEvaluation).save([
      {
        valuer: author,
        business: doceria,
        description: 'ok',
        note: 5,
        date: new Date(),
      },
      {
        valuer: author,
        business: doceria,
        description: 'bom',
        note: 4,
        date: new Date(),
      },
    ]);

    const res = await get<Page<AdminRow>>('/business/admin/list', {
      q: 'doceria',
    });

    expect(res.total).toBe(1);
    expect(res.items[0]).toMatchObject({
      name: 'Doceria da Ana',
      description: 'Negócio criado em teste',
      deliveryMethods: ['POST'],
      categories: [{ name: 'Doces' }],
      address: { city: 'Recife' },
      seller: { user: { name: seller.entity.name } },
      reviewsCount: 2,
      reportsCount: 1,
    });
    expect(JSON.stringify(res)).not.toMatch(/"password"/);
  });

  it('admin/list ordena por nome e pagina', async () => {
    for (const name of ['Bravo', 'Alfa', 'Charlie'])
      await t.factories.business({ name });

    const first = await get<Page<AdminRow>>('/business/admin/list', {
      sort: 'name',
      limit: 2,
    });
    expect(first.items.map((b) => b.name)).toEqual(['Alfa', 'Bravo']);
    expect(first.totalPages).toBe(2);

    const desc = await get<Page<AdminRow>>('/business/admin/list', {
      sort: '-name',
    });
    expect(desc.items.map((b) => b.name)).toEqual(['Charlie', 'Bravo', 'Alfa']);

    await t
      .api()
      .get('/business/admin/list')
      .query({ sort: 'qualquer' })
      .set(admin.header)
      .expect(400);
  });

  it('stats/summary conta negócios por status no banco', async () => {
    await t.factories.business({ status: Status.ACTIVE });
    await t.factories.business({ status: Status.ACTIVE });
    await t.factories.business({ status: Status.INACTIVE });
    await t.factories.business({ status: Status.UNDER_ANALYSIS });

    expect(await get('/business/stats/summary')).toEqual({
      total: 4,
      byStatus: { ACTIVE: 2, INACTIVE: 1, UNDER_ANALYSIS: 1, BLOCKED: 0 },
    });
  });

  it('stats/created agrupa negócios criados por dia', async () => {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    await t.factories.business({ createdAt: day });
    await t.factories.business({ createdAt: day });
    await t.factories.business({ createdAt: new Date('2020-01-01') });

    const series = await get<{ date: string; count: number }[]>(
      '/business/stats/created',
      { days: 30 },
    );
    expect(series.reduce((n, p) => n + p.count, 0)).toBe(2);
  });

  it('sites/find-all-optimized pagina a tabela do painel', async () => {
    for (let i = 0; i < 3; i++)
      await t.factories.site({ type: TypeSite.POSTED_PAGE });

    const res = await get<Page<{ negocio: string; status: string }>>(
      '/site/find-all-optimized',
      { page: 2, limit: 2 },
    );
    expect(res).toMatchObject({ total: 3, page: 2, totalPages: 2 });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].status).toBe('Visível');
  });

  it('nada disso é aberto a quem não é ADMIN', async () => {
    const seller = await t.auth.as('SELLER');
    for (const path of [
      '/business/admin/list',
      '/business/stats/summary',
      '/business/stats/created',
      '/site/find-all-optimized',
    ])
      await t.api().get(path).set(seller.header).expect(403);
  });
});
