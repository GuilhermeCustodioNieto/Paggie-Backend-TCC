import { pngBuffer } from '../support/images';
import { createTestApp, TestApp } from '../support/test-app';

const C1 = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0101';
const C2 = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0102';

const component = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  parentId: null,
  componentName: 'TextBuilder',
  x: 10,
  y: 20,
  width: 100,
  height: '50%',
  props: { text: 'oi' },
  ...extra,
});

describe('Salvamento do editor (E1.3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function ownerPage() {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const site = await t.factories.site({ business });
    return { seller, page: site.index };
  }

  const save = (
    header: { Authorization: string },
    pageId: string,
    components: unknown[],
    version?: number,
  ) => {
    const req = t
      .api()
      .post(`/components/bulk/${pageId}`)
      .set(header)
      .field('components', JSON.stringify(components));
    return version === undefined ? req : req.field('version', String(version));
  };

  it('cada save devolve a versão seguinte', async () => {
    const { seller, page } = await ownerPage();

    const first = await save(seller.header, page.id, [component(C1)], 0).expect(
      201,
    );
    expect((first.body as { version: number }).version).toBe(1);
    const second = await save(
      seller.header,
      page.id,
      [component(C1)],
      1,
    ).expect(201);
    expect((second.body as { version: number }).version).toBe(2);
  });

  it('save atrasado de outra aba → 409 e não apaga o trabalho mais novo [B13]', async () => {
    const { seller, page } = await ownerPage();
    await save(
      seller.header,
      page.id,
      [component(C1), component(C2)],
      0,
    ).expect(201);

    // Aba antiga, que só conhecia C1, tenta salvar com a versão 0.
    const stale = await save(seller.header, page.id, [component(C1)], 0).expect(
      409,
    );

    expect((stale.body as { message: string }).message).toMatch(
      /alterada em outra aba/,
    );
    expect(
      await t.sql('SELECT id FROM component WHERE "pageId" = $1', [page.id]),
    ).toHaveLength(2);
  });

  it('medidas numéricas e CSS são guardadas como texto [B14]', async () => {
    const { seller, page } = await ownerPage();
    await save(seller.header, page.id, [component(C1)]).expect(201);
    const [row] = await t.sql<{ width: string; height: string }>(
      'SELECT width, height FROM component WHERE id = $1',
      [C1],
    );
    expect(row).toEqual({ width: '100', height: '50%' });
  });

  it('imagem do componente vai para o storage e volta como imageUrl', async () => {
    const { seller, page } = await ownerPage();

    const res = await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(seller.header)
      .field(
        'components',
        JSON.stringify([
          component(C1, {
            componentName: 'CustomImage',
            data: { type: 'image', imageField: 'file_0' },
          }),
        ]),
      )
      .attach('file_0', await pngBuffer(), 'foto.png')
      .expect(201);

    const saved = (res.body as { components: { data: { imageUrl: string } }[] })
      .components[0];
    expect(saved.data.imageUrl).toMatch(/\/images\/component\//);
    expect(t.storage.objects.size).toBe(1);

    // Novo upload troca a imagem e apaga a anterior; remover o componente apaga a imagem.
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(seller.header)
      .field(
        'components',
        JSON.stringify([
          component(C1, {
            componentName: 'CustomImage',
            data: { type: 'image', imageField: 'file_0' },
          }),
        ]),
      )
      .attach('file_0', await pngBuffer(), 'foto2.png')
      .expect(201);
    expect(t.storage.objects.size).toBe(1);
    await save(seller.header, page.id, []).expect(201);
    expect(t.storage.objects.size).toBe(0);
  });

  it('versão inválida → 400', async () => {
    const { seller, page } = await ownerPage();
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(seller.header)
      .field('components', '[]')
      .field('version', 'abc')
      .expect(400);
  });
});

describe('Páginas do site', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('nova página fica no site e ganha slug único a partir do título', async () => {
    const seller = await t.auth.as('SELLER');
    const site = await t.factories.site({
      business: await t.factories.business({ seller: seller.seller }),
    });

    const create = (title: string) =>
      t
        .api()
        .post('/pages')
        .set(seller.header)
        .send({ title, siteId: site.id })
        .expect(201);
    const a = (await create('Quem Somos')).body as {
      slug: string;
      site: { id: string };
    };
    const b = (await create('Quem Somos')).body as { slug: string };

    expect(a.slug).toBe('quem-somos');
    expect(a.site.id).toBe(site.id);
    expect(b.slug).toBe('quem-somos-2');
  });
});
