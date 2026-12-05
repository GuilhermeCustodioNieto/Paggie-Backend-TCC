import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { createTestApp, TestApp } from '../support/test-app';

/**
 * No SQL Server (collation padrão) LIKE ignorava maiúsculas/minúsculas.
 * Após a migração para PostgreSQL as buscas precisam manter esse comportamento.
 */
describe('Buscas textuais sem diferenciar maiúsculas/minúsculas', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(() => t.reset());

  afterAll(() => t.close());

  it('GET /business/search/apply?search= encontra pelo nome', async () => {
    for (const name of ['Doceria da Ana', 'Oficina Central']) {
      const business = await t.factories.business({
        name,
        status: Status.ACTIVE,
      });
      await t.factories.site({ business, type: TypeSite.POSTED_PAGE });
    }

    const res = await t
      .api()
      .get('/business/search/apply')
      .query({ search: 'DOCERIA' })
      .expect(200);

    const names = (res.body as { items: { name: string }[] }).items.map(
      (b) => b.name,
    );
    expect(names).toEqual(['Doceria da Ana']);
  });

  it('GET /users/filter/name encontra pelo nome', async () => {
    const session = await t.auth.as('ADMIN');
    await t.factories.user({ name: 'Maria Souza' });

    const res = await t
      .api()
      .get('/users/filter/name')
      .query({ name: 'maria' })
      .set(session.header)
      .expect(200);

    const names = (res.body as { name: string }[]).map((u) => u.name);
    expect(names).toEqual(['Maria Souza']);
  });

  it('GET /users/filter/email encontra pelo e-mail', async () => {
    const session = await t.auth.as('ADMIN');
    await t.factories.user({ email: 'Contato.Loja@paggie.test' });

    const res = await t
      .api()
      .get('/users/filter/email')
      .query({ email: 'contato.loja' })
      .set(session.header)
      .expect(200);

    const emails = (res.body as { email: string }[]).map((u) => u.email);
    expect(emails).toEqual(['Contato.Loja@paggie.test']);
  });
});
