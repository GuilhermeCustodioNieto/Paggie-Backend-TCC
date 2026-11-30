import { randomUUID } from 'crypto';
import { Component } from '../../src/components/entities/component.entity';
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

  beforeEach(() => t.reset());

  afterAll(() => t.close());

  const component = (overrides: Partial<Record<string, unknown>> = {}) => ({
    id: randomUUID(),
    parentId: null,
    componentName: 'Text',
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
    const page = await t.factories.page();
    const a = component({ y: 1 });
    const b = component({ y: 2, parentId: a.id });

    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [a, b] })
      .expect(201);

    const saved = await componentsOf(page.id);
    expect(saved.map((c) => c.id)).toEqual([a.id, b.id]);
    expect(saved[1].parentId).toBe(a.id);
    expect(saved[0].props).toEqual({ text: 'Olá' });
  });

  it('atualiza os existentes e apaga os que não vieram no body', async () => {
    const page = await t.factories.page();
    const keep = component({ y: 1 });
    const drop = component({ y: 2 });
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [keep, drop] })
      .expect(201);

    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [{ ...keep, x: 99, props: { text: 'Novo' } }] })
      .expect(201);

    const saved = await componentsOf(page.id);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: keep.id, x: 99 });
    expect(saved[0].props).toEqual({ text: 'Novo' });
  });

  it('lista vazia apaga só os componentes daquela página', async () => {
    const page = await t.factories.page();
    const other = await t.factories.page();
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [component()] })
      .expect(201);
    await t
      .api()
      .post(`/components/bulk/${other.id}`)
      .send({ components: [component()] })
      .expect(201);

    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [] })
      .expect(201);

    expect(await componentsOf(page.id)).toHaveLength(0);
    expect(await componentsOf(other.id)).toHaveLength(1);
  });

  it('grava aspas e SQL como texto, sem executar (S08)', async () => {
    const page = await t.factories.page();
    const other = await t.factories.page();
    await t
      .api()
      .post(`/components/bulk/${other.id}`)
      .send({ components: [component()] })
      .expect(201);
    const payload = `x'); DELETE FROM component; --`;

    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({
        components: [component({ componentName: payload, props: { payload } })],
      })
      .expect(201);

    const [saved] = await componentsOf(page.id);
    expect(saved.componentName).toBe(payload);
    expect(saved.props).toEqual({ payload });
    expect(await componentsOf(other.id)).toHaveLength(1);
  });

  it('rejeita pageId que não é UUID (S08)', async () => {
    const page = await t.factories.page();
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .send({ components: [component()] })
      .expect(201);

    await t
      .api()
      .post(`/components/bulk/${encodeURIComponent("x' OR '1'='1")}`)
      .send({ components: [] })
      .expect(400);

    expect(await componentsOf(page.id)).toHaveLength(1);
  });
});
