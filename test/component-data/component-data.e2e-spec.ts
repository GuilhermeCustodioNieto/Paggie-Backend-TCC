import { randomUUID } from 'node:crypto';
import { createTestApp, TestApp } from '../support/test-app';

/** /component-data: dados extras de um componente do editor, só do dono (ou ADMIN). */
describe('/component-data', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  async function ownedComponent() {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const site = await t.factories.site({ business });
    const page = await t.factories.page({ site });
    const componentId = randomUUID();
    await t
      .api()
      .post(`/components/bulk/${page.id}`)
      .set(seller.header)
      .send({
        components: [
          {
            id: componentId,
            parentId: null,
            componentName: 'TextBuilder',
            x: 0,
            y: 0,
            width: '100',
            height: '40',
            props: { text: 'Olá' },
          },
        ],
      })
      .expect(201);
    return { seller, componentId };
  }

  const payload = (componentId: string) => ({
    id: randomUUID(),
    type: 'product-carousel',
    props: { title: 'Promoções' },
    componentId,
  });

  it('dono cria, lê, altera e apaga', async () => {
    const { seller, componentId } = await ownedComponent();
    const body = payload(componentId);

    const created = await t
      .api()
      .post('/component-data')
      .set(seller.header)
      .send(body)
      .expect(201);
    const id = (created.body as { id: string }).id;

    const read = await t
      .api()
      .get(`/component-data/${id}`)
      .set(seller.header)
      .expect(200);
    expect(read.body).toMatchObject({ type: 'product-carousel' });

    await t
      .api()
      .patch(`/component-data/${id}`)
      .set(seller.header)
      .send({ props: { title: 'Ofertas' } })
      .expect(200);
    await t
      .api()
      .delete(`/component-data/${id}`)
      .set(seller.header)
      .expect((r) => expect([200, 204]).toContain(r.status));
    await t.api().get(`/component-data/${id}`).set(seller.header).expect(404);
  });

  it('400 com corpo inválido; 403 para quem não é dono; 404 inexistente; listagem só ADMIN', async () => {
    const { seller, componentId } = await ownedComponent();
    const other = await t.auth.as('SELLER');

    await t
      .api()
      .post('/component-data')
      .set(seller.header)
      .send({ type: 'x' })
      .expect(400);
    await t
      .api()
      .post('/component-data')
      .set(other.header)
      .send(payload(componentId))
      .expect(403);

    const created = await t
      .api()
      .post('/component-data')
      .set(seller.header)
      .send(payload(componentId))
      .expect(201);
    const id = (created.body as { id: string }).id;
    await t.api().get(`/component-data/${id}`).set(other.header).expect(403);
    await t.api().delete(`/component-data/${id}`).set(other.header).expect(403);
    await t
      .api()
      .get(`/component-data/${randomUUID()}`)
      .set(seller.header)
      .expect(404);

    await t.api().get('/component-data').set(seller.header).expect(403);
    const admin = await t.auth.as('ADMIN');
    await t.api().get('/component-data').set(admin.header).expect(200);
  });
});
