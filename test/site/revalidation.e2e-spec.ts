import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { createTestApp, TestApp } from '../support/test-app';

/** Front falso que registra os pedidos de revalidação. */
function fakeFront() {
  const calls: { secret: string | undefined; tags: string[] }[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (c: Buffer) => (body += c.toString()));
    req.on('end', () => {
      calls.push({
        secret: req.headers['x-revalidate-secret'] as string | undefined,
        tags: (JSON.parse(body) as { tags: string[] }).tags,
      });
      res.end('{}');
    });
  });
  return { server, calls };
}

describe('Revalidação ISR do front (E2.2)', () => {
  let t: TestApp;
  const front = fakeFront();

  beforeAll(async () => {
    await new Promise<void>((r) => front.server.listen(0, '127.0.0.1', r));
    const { port } = front.server.address() as AddressInfo;
    process.env.FRONT_REVALIDATE_URL = `http://127.0.0.1:${port}/api/revalidate`;
    process.env.REVALIDATE_SECRET = 'segredo-de-revalidacao-teste';
    t = await createTestApp();
  });
  beforeEach(async () => {
    await t.reset();
    front.calls.length = 0;
  });
  afterAll(async () => {
    delete process.env.FRONT_REVALIDATE_URL;
    delete process.env.REVALIDATE_SECRET;
    await t.close();
    front.server.close();
  });

  it('publicar o site pede a regeneração da página dele e da vitrine, com o segredo', async () => {
    const seller = await t.auth.as('SELLER');
    const site = await t.factories.site({
      business: await t.factories.business({ seller: seller.seller }),
    });

    await t
      .api()
      .patch(`/site/${site.id}`)
      .set(seller.header)
      .send({ type: TypeSite.POSTED_PAGE })
      .expect(200);

    expect(front.calls).toEqual([
      {
        secret: 'segredo-de-revalidacao-teste',
        tags: [`site:${site.slug}`, 'storefront'],
      },
    ]);
  });

  it('trocar o slug revalida o novo e o antigo', async () => {
    const seller = await t.auth.as('SELLER');
    const site = await t.factories.site({
      business: await t.factories.business({ seller: seller.seller }),
    });

    await t
      .api()
      .patch(`/site/${site.id}/slug`)
      .set(seller.header)
      .send({ slug: 'endereco-novo' })
      .expect(200);

    const tags = front.calls.flatMap((c) => c.tags);
    expect(tags).toEqual(
      expect.arrayContaining(['site:endereco-novo', `site:${site.slug}`]),
    );
  });

  it('front fora do ar não quebra a escrita', async () => {
    front.server.close();
    const seller = await t.auth.as('SELLER');
    const site = await t.factories.site({
      business: await t.factories.business({ seller: seller.seller }),
    });
    await t
      .api()
      .patch(`/site/${site.id}`)
      .set(seller.header)
      .send({ type: TypeSite.POSTED_PAGE })
      .expect(200);
  });
});
