import { randomUUID } from 'crypto';
import { Component } from '../../src/components/entities/component.entity';
import { Page } from '../../src/pages/entities/page.entity';
import { Seller } from '../../src/seller/entities/seller.entity';
import { Session } from '../support/auth';
import { createTestApp, TestApp } from '../support/test-app';

/**
 * POST /components/bulk/:pageId — salvamento do editor (debounce de 300 ms).
 * Apaga da página os componentes que não vieram no body e faz upsert do resto.
 */
describe('POST /components/bulk/:pageId', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  let owner: Session & { seller: Seller };

  beforeEach(async () => {
    await t.reset();
    owner = await t.auth.as('SELLER');
  });

  /** Página de um site cujo negócio pertence ao `seller` (padrão: owner). */
  const ownedPage = async (seller: Seller = owner.seller): Promise<Page> => {
    const business = await t.factories.business({ seller });
    const site = await t.factories.site({ business });
    return t.factories.page({ site });
  };

  const bulk = (
    pageId: string,
    components: unknown[],
    session: Pick<Session, 'header'> = owner,
  ) =>
    t
      .api()
      .post(`/components/bulk/${pageId}`)
      .set(session.header)
      .send({ components });

  afterAll(() => t.close());

  const component = (overrides: Partial<Record<string, unknown>> = {}) => ({
    id: randomUUID(),
    parentId: null,
    componentName: 'TextBuilder',
    x: 10,
    y: 20,
    width: '300',
    height: '120',
    props: { text: 'Olá' },
    ...overrides,
  });

  const componentsOf = (pageId: string) =>
    t.dataSource
      .getRepository(Component)
      .find({ where: { pageId }, order: { y: 'ASC' } });

  it('cria os componentes da página', async () => {
    const page = await ownedPage();
    const a = component({ y: 1 });
    const b = component({ y: 2, parentId: a.id });

    await bulk(page.id, [a, b]).expect(201);

    const saved = await componentsOf(page.id);
    expect(saved.map((c) => c.id)).toEqual([a.id, b.id]);
    expect(saved[1].parentId).toBe(a.id);
    expect(saved[0].props).toEqual({ text: 'Olá' });
  });

  it('recusa link com javascript:/data: (XSS no site público) e não apaga nada', async () => {
    const page = await ownedPage();
    const kept = component({ y: 1 });
    await bulk(page.id, [kept]).expect(201);

    for (const href of [
      'javascript:alert(document.cookie)',
      'data:text/html,x',
    ]) {
      const res = await bulk(page.id, [
        component({ componentName: 'CustomLink', props: { label: 'x', href } }),
      ]).expect(400);
      expect(JSON.stringify(res.body)).toContain('Link inválido');
    }
    expect((await componentsOf(page.id)).map((c) => c.id)).toEqual([kept.id]);

    await bulk(page.id, [
      component({
        componentName: 'CustomLink',
        props: { label: 'Fale conosco', href: 'https://wa.me/5511999999999' },
      }),
    ]).expect(201);
  });

  it('atualiza os existentes e apaga os que não vieram no body', async () => {
    const page = await ownedPage();
    const keep = component({ y: 1 });
    const drop = component({ y: 2 });
    await bulk(page.id, [keep, drop]).expect(201);

    await bulk(page.id, [{ ...keep, x: 99, props: { text: 'Novo' } }]).expect(
      201,
    );

    const saved = await componentsOf(page.id);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: keep.id, x: 99 });
    expect(saved[0].props).toEqual({ text: 'Novo' });
  });

  it('lista vazia apaga só os componentes daquela página', async () => {
    const page = await ownedPage();
    const other = await ownedPage();
    await bulk(page.id, [component()]).expect(201);
    await bulk(other.id, [component()]).expect(201);

    await bulk(page.id, []).expect(201);

    expect(await componentsOf(page.id)).toHaveLength(0);
    expect(await componentsOf(other.id)).toHaveLength(1);
  });

  it('grava aspas e SQL como texto, sem executar (S08)', async () => {
    const page = await ownedPage();
    const other = await ownedPage();
    await bulk(other.id, [component()]).expect(201);
    const payload = `x'); DELETE FROM component; --`;

    await bulk(page.id, [component({ props: { payload } })]).expect(201);

    const [saved] = await componentsOf(page.id);
    expect(saved.props).toEqual({ payload });
    expect(await componentsOf(other.id)).toHaveLength(1);
  });

  it('valida o payload: componentName fora da lista, medida e UUID (S08)', async () => {
    const page = await ownedPage();
    for (const bad of [
      { componentName: `x'); DELETE FROM component; --` },
      { width: '10px; background:url(x)' },
      { parentId: "1' OR '1'='1" },
      { id: 'nao-e-uuid' },
      { x: 'abc' },
    ]) {
      await bulk(page.id, [component(bad)]).expect(400);
    }
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(owner.header)
      .send({ components: 'não é json' })
      .expect(400);
    expect(await componentsOf(page.id)).toHaveLength(0);
  });

  it('aceita o formato do editor: string JSON, medidas numéricas e campos extras', async () => {
    const page = await ownedPage();
    const fromEditor = component({
      width: 300,
      height: 120,
      pageId: 'ignorado',
      createdAt: '2026-01-01',
      data: { id: randomUUID(), type: 'text', imageField: 'file_0' },
    });
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(owner.header)
      .field('components', JSON.stringify([fromEditor]))
      .expect(201);
    const [saved] = await componentsOf(page.id);
    expect(saved).toMatchObject({ width: '300', height: '120' });
  });

  it('rejeita pageId que não é UUID (S08)', async () => {
    const page = await ownedPage();
    await bulk(page.id, [component()]).expect(201);

    await bulk(encodeURIComponent("x' OR '1'='1"), []).expect(400);

    expect(await componentsOf(page.id)).toHaveLength(1);
  });

  describe('autorização (S11/S12)', () => {
    it('exige token', async () => {
      const page = await ownedPage();
      await t
        .api()
        .post(`/components/bulk/${page.id}`)
        .send({ components: [] })
        .expect(401);
    });

    it('outro vendedor não altera nem apaga a página', async () => {
      const page = await ownedPage();
      await bulk(page.id, [component()]).expect(201);

      const intruder = await t.auth.as('SELLER');
      await bulk(page.id, [], intruder).expect(403);
      expect(await componentsOf(page.id)).toHaveLength(1);
    });

    it('não sequestra componente de outra página pelo id', async () => {
      const victimPage = await ownedPage((await t.factories.seller()).seller);
      const stolen = component();
      await t.dataSource.getRepository(Component).save({
        ...stolen,
        pageId: victimPage.id,
      });

      const myPage = await ownedPage();
      await bulk(myPage.id, [{ ...stolen, props: { text: 'meu' } }]).expect(
        403,
      );
      const [kept] = await componentsOf(victimPage.id);
      expect(kept.props).toEqual({ text: 'Olá' });
    });

    it('ADMIN pode salvar qualquer página', async () => {
      const page = await ownedPage();
      const admin = await t.auth.as('ADMIN');
      await bulk(page.id, [component()], admin).expect(201);
    });
  });
});
