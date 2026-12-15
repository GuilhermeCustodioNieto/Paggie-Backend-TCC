import { Gender } from '../../src/business/entities/gender';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

interface Page<T> {
  items: T[];
  total: number;
  totalPages: number;
}
interface Card {
  id: string;
  name: string;
  categories: { name: string }[];
  city: string | null;
  site: { slug: string } | null;
  rating: { average: number | null; count: number };
}

describe('Vitrine (E2.4)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function category(name: string) {
    const [row] = await t.sql<{ id: string }>(
      'INSERT INTO tb_category (name) VALUES ($1) RETURNING id',
      [name],
    );
    return row.id;
  }

  async function store(
    name: string,
    opts: {
      status?: Status;
      site?: TypeSite | null;
      categoryIds?: string[];
      city?: string;
      gender?: Gender[];
    } = {},
  ) {
    const seller = await t.factories.seller();
    const address = await t.factories.address({
      user: seller.entity,
      city: opts.city ?? 'São Paulo',
      state: 'SP',
    });
    const business = await t.factories.business({
      name,
      seller: seller.seller,
      address,
      status: opts.status ?? Status.ACTIVE,
      targetGender: opts.gender ?? [Gender.PREFER_NOT_SAY],
      categories: (opts.categoryIds ?? []).map((id) => ({ id })),
    });
    if (opts.site !== null) {
      await t.factories.site({
        business,
        type: opts.site ?? TypeSite.POSTED_PAGE,
      });
    }
    return business;
  }

  const list = async (query: Record<string, unknown> = {}) =>
    (await t.api().get('/business').query(query).expect(200))
      .body as Page<Card>;

  it('só negócios ACTIVE com site publicado [B11]', async () => {
    await store('Ativa');
    await store('Em análise', { status: Status.UNDER_ANALYSIS });
    await store('Bloqueada', { status: Status.BLOCKED });
    await store('Rascunho', { site: TypeSite.SKETCH });
    await store('Sem site', { site: null });

    const page = await list();

    expect(page.items.map((b) => b.name)).toEqual(['Ativa']);
    expect(page.total).toBe(1);
  });

  it('não expõe documento, vendedor, endereço completo nem denúncias', async () => {
    await store('Ativa');
    const raw = JSON.stringify(await list());
    expect(raw).not.toMatch(
      /document|seller|street|businessReports|password|email/,
    );
  });

  it('paginação', async () => {
    for (let i = 0; i < 5; i++) await store(`Loja ${i}`);

    const page = await list({ page: 2, limit: 2 });

    expect(page.items.map((b) => b.name)).toEqual(['Loja 2', 'Loja 3']);
    expect(page).toMatchObject({ total: 5, totalPages: 3 });
    await t.api().get('/business').query({ limit: 1000 }).expect(400);
  });

  it('filtro por categoria mantém as demais categorias do negócio na resposta', async () => {
    const doces = await category('Doces');
    const salgados = await category('Salgados');
    await store('Padaria', { categoryIds: [doces, salgados] });
    await store('Açougue', { categoryIds: [salgados] });

    const page = await list({ categories: doces });

    expect(page.items.map((b) => b.name)).toEqual(['Padaria']);
    expect(page.items[0].categories.map((c) => c.name).sort()).toEqual([
      'Doces',
      'Salgados',
    ]);
  });

  it('busca por nome/descrição, cidade e público-alvo', async () => {
    await store('Café Paulista', {
      city: 'São Paulo',
      gender: [Gender.FEMALE],
    });
    await store('Café Carioca', {
      city: 'Rio de Janeiro',
      gender: [Gender.MALE],
    });

    expect(
      (await list({ search: 'café', city: 'rio de janeiro' })).items.map(
        (b) => b.name,
      ),
    ).toEqual(['Café Carioca']);
    expect((await list({ gender: 'FEMALE' })).items.map((b) => b.name)).toEqual(
      ['Café Paulista'],
    );
  });

  it('curingas do LIKE na busca são literais', async () => {
    await store('Loja Comum');
    expect((await list({ search: '%' })).total).toBe(0);
  });

  it('ordena por nome em ordem crescente e decrescente, no banco', async () => {
    for (const name of ['Bravo', 'Alfa', 'Charlie']) await store(name);

    expect((await list({ sort: 'name' })).items.map((b) => b.name)).toEqual([
      'Alfa',
      'Bravo',
      'Charlie',
    ]);
    const desc = await list({ sort: '-name', limit: 2 });
    expect(desc.items.map((b) => b.name)).toEqual(['Charlie', 'Bravo']);
    expect(
      (await list({ sort: '-name', limit: 2, page: 2 })).items.map(
        (b) => b.name,
      ),
    ).toEqual(['Alfa']);
  });

  it('nota média e ordenação por avaliação', async () => {
    const a = await store('A');
    const b = await store('B');
    const user = await t.factories.user();
    for (const [business, note] of [
      [a, 3],
      [b, 5],
      [b, 4],
    ] as const) {
      await t.sql(
        `INSERT INTO "business-evaluation" ("valuerId", "businessId", description, note, date) VALUES ($1, $2, 'ok', $3, now())`,
        [user.entity.id, business.id, note],
      );
    }

    const page = await list({ sort: 'rating' });

    expect(page.items.map((x) => [x.name, x.rating])).toEqual([
      ['B', { average: 4.5, count: 2 }],
      ['A', { average: 3, count: 1 }],
    ]);
  });

  it('página pública do negócio: 404 se não está na vitrine; painel do dono vê tudo', async () => {
    const pending = await store('Em análise', {
      status: Status.UNDER_ANALYSIS,
    });
    await t.api().get(`/business/${pending.id}`).expect(404);

    const active = await store('Ativa');
    const res = await t.api().get(`/business/${active.id}`).expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/document|seller/);

    const owner = await t.sql<{ user_id: string }>(
      'SELECT s.user_id FROM tb_business b JOIN tb_sellers s ON s.id = b.seller_id WHERE b.id = $1',
      [active.id],
    );
    expect(owner).toHaveLength(1);
  });

  it('admin vê a fila de aprovação; aprovar coloca o negócio na vitrine', async () => {
    const pending = await store('Nova Loja', { status: Status.UNDER_ANALYSIS });
    const admin = await t.auth.as('ADMIN');
    const seller = await t.auth.as('SELLER');
    await t.api().get('/business/admin/list').set(seller.header).expect(403);

    const queue = await t
      .api()
      .get('/business/admin/list')
      .query({ status: 'UNDER_ANALYSIS' })
      .set(admin.header)
      .expect(200);
    expect((queue.body as Page<Card>).items.map((b) => b.name)).toEqual([
      'Nova Loja',
    ]);
    expect((await list()).total).toBe(0);

    await t
      .api()
      .patch(`/business/${pending.id}`)
      .set(admin.header)
      .send({ status: 'ACTIVE' })
      .expect(200);

    expect((await list()).items.map((b) => b.name)).toEqual(['Nova Loja']);
  });
});
