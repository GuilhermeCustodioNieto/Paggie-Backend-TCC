import { COMPONENT_NAMES } from '../../src/components/component-names';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { pngBuffer } from '../support/images';
import { createTestApp, TestApp } from '../support/test-app';

const uuid = (n: number) =>
  `0b6f3c43-4a0f-4f4b-9a0e-${String(n).padStart(12, '0')}`;
const component = (n: number, extra: Record<string, unknown> = {}) => ({
  id: uuid(n),
  componentName: 'TextBuilder',
  x: 0,
  y: n,
  width: 10,
  height: 10,
  props: { text: `c${n}` },
  ...extra,
});

describe('Limites do plano e templates (B10, P3)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function sellerSite() {
    const seller = await t.auth.as('SELLER');
    const site = await t.factories.site({
      business: await t.factories.business({ seller: seller.seller }),
    });
    return { seller, site };
  }

  describe('plano gratuito (3 páginas, 10 tipos de componente por página)', () => {
    it('quarta página → 403 com código PLAN_LIMIT', async () => {
      const { seller, site } = await sellerSite();
      const create = (title: string) =>
        t
          .api()
          .post('/pages')
          .set(seller.header)
          .send({ title, siteId: site.id });
      await create('Sobre').expect(201);
      await create('Contato').expect(201);

      const res = await create('Extra').expect(403);

      expect(res.body).toMatchObject({
        code: 'PLAN_LIMIT',
        limits: { pagesLimit: 3 },
      });
    });

    // "Acesso a 10 componentes" = tipos de componente, não quantidade:
    // os modelos do cadastro têm de 14 a 31 elementos de 5 tipos.
    const typed = (n: number, kinds: number) =>
      Array.from({ length: n }, (_, i) =>
        component(i + 1, { componentName: COMPONENT_NAMES[i % kinds] }),
      );

    it('página com 31 elementos de 5 tipos (como os modelos) passa no gratuito', async () => {
      const { seller, site } = await sellerSite();
      await t
        .api()
        .post(`/components/bulk/${site.index.id}`)
        .set(seller.header)
        .field('components', JSON.stringify(typed(31, 5)))
        .expect(201);
    });

    it('11 tipos de componente numa página → 403; 10 tipos passa', async () => {
      const { seller, site } = await sellerSite();
      const save = (kinds: number) =>
        t
          .api()
          .post(`/components/bulk/${site.index.id}`)
          .set(seller.header)
          .field('components', JSON.stringify(typed(kinds, kinds)));

      const res = await save(11).expect(403);
      expect(res.body).toMatchObject({ code: 'PLAN_LIMIT' });
      expect(JSON.stringify(res.body)).toContain('tipos de componente');
      await save(10).expect(201);
    });

    it('componente avulso de um 11º tipo → 403; mais um de tipo já usado passa', async () => {
      const { seller, site } = await sellerSite();
      await t
        .api()
        .post(`/components/bulk/${site.index.id}`)
        .set(seller.header)
        .field('components', JSON.stringify(typed(10, 10)))
        .expect(201);
      const one = (n: number, componentName: string) =>
        t
          .api()
          .post('/components')
          .set(seller.header)
          .send({ ...component(n, { componentName }), pageId: site.index.id });
      await one(50, COMPONENT_NAMES[3]).expect(201);
      await one(51, COMPONENT_NAMES[10]).expect(403);
    });

    it('plano sem limite (Premium) libera', async () => {
      const { seller, site } = await sellerSite();
      await t.sql(
        `UPDATE tb_plans SET "componentsLimit" = NULL WHERE id = (SELECT plan_id FROM tb_sellers WHERE id = $1)`,
        [seller.seller.id],
      );
      await t
        .api()
        .post(`/components/bulk/${site.index.id}`)
        .set(seller.header)
        .field(
          'components',
          JSON.stringify(
            Array.from({ length: 15 }, (_, i) => component(i + 1)),
          ),
        )
        .expect(201);
    });
  });

  describe('templates', () => {
    async function template(name: string) {
      const site = await t.factories.site({ name, type: TypeSite.TEMPLATE });
      return site;
    }

    it('só o admin transforma um site em template', async () => {
      const { seller, site } = await sellerSite();
      await t
        .api()
        .patch(`/site/${site.id}`)
        .set(seller.header)
        .send({ type: 'TEMPLATE' })
        .expect(403);
      const admin = await t.auth.as('ADMIN');
      await t
        .api()
        .patch(`/site/${site.id}`)
        .set(admin.header)
        .send({ type: 'TEMPLATE' })
        .expect(200);
    });

    it('catálogo: plano gratuito libera só o primeiro', async () => {
      await template('B Moderno');
      await template('A Clássico');
      const { seller } = await sellerSite();

      const res = await t
        .api()
        .get('/site/templates')
        .set(seller.header)
        .expect(200);

      expect(
        (res.body as { name: string; available: boolean }[]).map((x) => [
          x.name,
          x.available,
        ]),
      ).toEqual([
        ['A Clássico', true],
        ['B Moderno', false],
      ]);
    });

    it('aplicar copia páginas, componentes (com hierarquia) e imagens; template fica intacto', async () => {
      const admin = await t.auth.as('ADMIN');
      const tpl = await template('A Clássico');
      await t
        .api()
        .post(`/components/bulk/${tpl.index.id}`)
        .set(admin.header)
        .field(
          'components',
          JSON.stringify([
            component(1, { componentName: 'Section' }),
            component(2, {
              parentId: uuid(1),
              componentName: 'CustomImage',
              data: { type: 'image', imageField: 'file_1' },
            }),
          ]),
        )
        .attach('file_1', await pngBuffer(), 'a.png')
        .expect(201);
      const { seller, site } = await sellerSite();

      await t
        .api()
        .post(`/site/${site.id}/apply-template`)
        .set(seller.header)
        .send({ templateId: tpl.id })
        .expect(201);

      const copied = await t.sql<{
        id: string;
        parentId: string | null;
        image_key: string | null;
      }>(
        `SELECT c.id, c."parentId", d.image_key FROM component c
           JOIN tb_page p ON p.id = c."pageId" LEFT JOIN component_data d ON d."componentId" = c.id
          WHERE p."siteId" = $1 ORDER BY c.y`,
        [site.id],
      );
      expect(copied).toHaveLength(2);
      expect(copied[0].id).not.toBe(uuid(1));
      expect(copied[1].parentId).toBe(copied[0].id);
      expect(copied[1].image_key).toMatch(/^images\/component\//);
      expect(t.storage.objects.size).toBe(2); // imagem copiada, não compartilhada

      // index do site aponta para a cópia da home; o template continua igual
      const [{ index_page_id }] = await t.sql<{ index_page_id: string }>(
        'SELECT index_page_id FROM tb_site WHERE id = $1',
        [site.id],
      );
      expect(index_page_id).not.toBe(tpl.index.id);
      expect(
        await t.sql('SELECT id FROM component WHERE "pageId" = $1', [
          tpl.index.id,
        ]),
      ).toHaveLength(2);
    });

    it('template fora do plano → 403; template inexistente → 404; site de outro → 403', async () => {
      await template('A Clássico');
      const locked = await template('B Moderno');
      const { seller, site } = await sellerSite();
      const apply = (siteId: string, templateId: string) =>
        t
          .api()
          .post(`/site/${siteId}/apply-template`)
          .set(seller.header)
          .send({ templateId });

      await apply(site.id, locked.id).expect(403);
      await apply(site.id, uuid(999)).expect(404);
      const other = await sellerSite();
      await apply(other.site.id, locked.id).expect(403);
    });

    it('pré-visualização do template para vendedores', async () => {
      const tpl = await template('A Clássico');
      const { seller } = await sellerSite();
      await t.api().get(`/site/templates/${tpl.id}/preview`).expect(401);
      const res = await t
        .api()
        .get(`/site/templates/${tpl.id}/preview`)
        .set(seller.header)
        .expect(200);
      expect((res.body as { page: { title: string } }).page.title).toBe('Home');
    });
  });
});
