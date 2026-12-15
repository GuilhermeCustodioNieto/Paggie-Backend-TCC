import { Status } from '../../src/user/entities/status';
import { Plan } from '../../src/plans/entities/plan.entity';
import { Session } from '../support/auth';
import { createTestApp, TestApp } from '../support/test-app';

interface Page<T = Record<string, unknown>> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Listagens do painel do admin paginadas e filtradas no banco [E1.6]. */
describe('Listagens do admin (E1.6)', () => {
  let t: TestApp;
  let admin: Session;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(async () => {
    await t.reset();
    admin = await t.auth.as('ADMIN');
  });
  afterAll(() => t.close());

  const get = <T = Page>(path: string, query: Record<string, unknown> = {}) =>
    t
      .api()
      .get(path)
      .query(query)
      .set(admin.header)
      .expect(200)
      .then((r) => r.body as T);

  it.each([
    '/users',
    '/users/dashboard',
    '/admin',
    '/sellers',
    '/addresses',
    '/business-report',
    '/report',
    '/reviews',
    '/cart',
    '/cart-items',
    '/order-item',
    '/components',
    '/component-data',
  ])(
    '%s devolve { items, total, page, limit, totalPages } e recusa limit > 100',
    async (path) => {
      const body = await get(path, { page: 1, limit: 5 });
      expect(body).toMatchObject({ page: 1, limit: 5 });
      expect(Array.isArray(body.items)).toBe(true);
      expect(typeof body.total).toBe('number');

      await t
        .api()
        .get(path)
        .query({ limit: 1000 })
        .set(admin.header)
        .expect(400);
    },
  );

  it('/users pagina no banco, mais recentes primeiro', async () => {
    for (let i = 0; i < 3; i++)
      await t.factories.user({ createdAt: new Date(2026, 0, i + 1) });

    const first = await get('/users', { page: 1, limit: 2 });
    // 3 usuários + o admin da sessão
    expect(first).toMatchObject({ total: 4, totalPages: 2 });
    expect(first.items).toHaveLength(2);
    const second = await get('/users', { page: 2, limit: 2 });
    expect(second.items).toHaveLength(2);
    const ids = [...first.items, ...second.items].map((u) => u.id);
    expect(new Set(ids).size).toBe(4);
  });

  it('/users/dashboard filtra por busca, status, vendedor e nível sem trazer inativos', async () => {
    await t.factories.user({ name: 'Maria Busca', status: Status.ACTIVE });
    await t.factories.user({ name: 'Inativa', status: Status.INACTIVE });
    await t.factories.user({ name: 'Bloqueado', status: Status.BLOCKED });
    const seller = await t.factories.seller();

    const all = await get('/users/dashboard');
    expect(all.items.map((u) => u.name)).not.toContain('Inativa');
    expect(all.total).toBe(4); // admin, Maria, Bloqueado, vendedor

    const search = await get('/users/dashboard', { q: 'maria bus' });
    expect(search.items.map((u) => u.name)).toEqual(['Maria Busca']);

    const blocked = await get('/users/dashboard', { status: 'BLOCKED' });
    expect(blocked.items.map((u) => u.name)).toEqual(['Bloqueado']);

    const sellers = await get('/users/dashboard', { seller: 'true' });
    expect(sellers.items.map((u) => u.id)).toEqual([seller.entity.id]);

    const nonSellers = await get('/users/dashboard', { seller: 'false' });
    expect(nonSellers.total).toBe(3);

    const admins = await get('/users/dashboard', { accessLevel: 'ADMIN' });
    expect(admins.items.map((u) => u.id)).toEqual([admin.user.id]);

    const notAdmins = await get('/users/dashboard', {
      accessLevel: 'COMMON,SELLER',
    });
    expect(notAdmins.total).toBe(3);
    expect(notAdmins.items.map((u) => u.id)).not.toContain(admin.user.id);

    await t
      .api()
      .get('/users/dashboard')
      .query({ status: 'QUALQUER' })
      .set(admin.header)
      .expect(400);
  });

  it('/users/stats/summary conta no banco (sem inativos)', async () => {
    await t.factories.user({ status: Status.BLOCKED });
    await t.factories.user({ status: Status.INACTIVE });
    await t.factories.seller();

    const summary = await get<Record<string, number>>('/users/stats/summary');
    expect(summary).toEqual({ total: 3, sellers: 1, blocked: 1, admins: 1 });
  });

  it('/users/stats/signups agrupa cadastros por dia', async () => {
    const day = new Date();
    day.setUTCHours(12, 0, 0, 0);
    const yesterday = new Date(day.getTime() - 24 * 3600 * 1000);
    await t.factories.user({ createdAt: yesterday });
    await t.factories.user({ createdAt: yesterday });
    await t.factories.user({ createdAt: new Date('2020-01-01') }); // fora da janela

    const series = await get<{ date: string; count: number }[]>(
      '/users/stats/signups',
      { days: 30 },
    );
    const y = yesterday.toISOString().slice(0, 10);
    expect(series.find((p) => p.date === y)).toEqual({ date: y, count: 2 });
    expect(series.some((p) => p.date.startsWith('2020'))).toBe(false);

    await t
      .api()
      .get('/users/stats/signups')
      .query({ days: 5000 })
      .set(admin.header)
      .expect(400);
  });

  it('/sellers/stats/plans conta vendedores por plano', async () => {
    const plus = await t.dataSource
      .getRepository(Plan)
      .findOneByOrFail({ name: 'Plano Plus' });
    await t.factories.seller();
    await t.factories.seller();
    await t.factories.seller({ plan: plus });

    const res = await get<{ plan: string; count: number }[]>(
      '/sellers/stats/plans',
    );
    expect(res).toEqual(
      expect.arrayContaining([
        { plan: 'Plano Gratuito', count: 2 },
        { plan: 'Plano Plus', count: 1 },
      ]),
    );
  });

  it('estatísticas são só do ADMIN', async () => {
    const common = await t.auth.as('COMMON');
    for (const path of [
      '/users/stats/summary',
      '/users/stats/signups',
      '/sellers/stats/plans',
    ])
      await t.api().get(path).set(common.header).expect(403);
  });
});

describe('Filtros de usuário do admin', () => {
  let t: TestApp;
  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('sem o parâmetro é 400; curinga do LIKE é literal', async () => {
    const admin = await t.auth.as('ADMIN');
    await t.factories.user({ name: 'Ana 100%' });
    await t.factories.user({ name: 'Bruno' });

    for (const path of ['/users/filter/name', '/users/filter/email'])
      await t.api().get(path).set(admin.header).expect(400);

    const res = await t
      .api()
      .get('/users/filter/name')
      .query({ name: '%' })
      .set(admin.header)
      .expect(200);
    expect((res.body as { name: string }[]).map((u) => u.name)).toEqual([
      'Ana 100%',
    ]);
  });
});
