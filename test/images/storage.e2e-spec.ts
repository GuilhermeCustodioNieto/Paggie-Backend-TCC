import { migrateLegacyImages } from '../../src/storage/migrate-legacy-images';
import { ImageService } from '../../src/storage/image.service';
import { pngBuffer } from '../support/images';
import { createTestApp, TestApp } from '../support/test-app';

describe('Imagens no storage, não no banco (E1.5)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('produto: upload vai para o storage e a API devolve URLs, sem base64 [B12]', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });

    const res = await t
      .api()
      .post('/products')
      .set(seller.header)
      .field('name', 'Bolo')
      .field('description', 'De cenoura')
      .field('price', '25.5')
      .field('quantity', '3')
      .field('businessId', business.id)
      .attach('images', await pngBuffer(), 'bolo.png')
      .attach('images', await pngBuffer(), 'bolo2.png')
      .expect(201);

    const body = res.body as { id: string; images: string[] };
    expect(body.images).toHaveLength(2);
    expect(body.images[0]).toMatch(
      /^\/api\/files\/images\/product\/[0-9a-f-]+\.webp$/,
    );
    expect(t.storage.objects.size).toBe(2);

    // A URL é servida (storage em memória) e a listagem não traz blobs.
    const image = await t
      .api()
      .get(body.images[0].replace('/api', ''))
      .expect(200);
    expect(image.headers['content-type']).toBe('image/webp');

    const list = await t
      .api()
      .get('/products')
      .query({ businessId: business.id })
      .expect(200);
    const raw = JSON.stringify(list.body);
    expect(raw).not.toMatch(/base64|imageData|imageKey/);
    expect((list.body as { total: number }).total).toBe(1);

    const [{ n }] = await t.sql<{ n: string }>(
      'SELECT count(*) AS n FROM tb_product_images WHERE "imageData" IS NOT NULL',
    );
    expect(Number(n)).toBe(0);
  });

  it('remover imagem do produto apaga do storage; só o dono pode', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    const product = await t.factories.product({ business });
    const upload = await t
      .api()
      .patch(`/products/upload-images/${product.id}`)
      .set(seller.header)
      .attach('images', await pngBuffer(), 'a.png')
      .expect(200);
    const [{ id: imageId }] = (upload.body as { images: { id: string }[] })
      .images;

    const intruder = await t.auth.as('SELLER');
    await t
      .api()
      .delete(`/products/${product.id}/images/${imageId}`)
      .set(intruder.header)
      .expect(403);
    await t
      .api()
      .delete(`/products/${product.id}/images/${imageId}`)
      .set(seller.header)
      .expect(204);

    expect(t.storage.objects.size).toBe(0);
  });

  it('logo do negócio: troca apaga a antiga e a busca devolve logoUrl', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });

    const first = await t
      .api()
      .patch(`/business/upload-logo/${business.id}`)
      .set(seller.header)
      .attach('logo', await pngBuffer(), 'l.png');
    expect(first.status).toBeLessThan(300);
    await t
      .api()
      .patch(`/business/upload-logo/${business.id}`)
      .set(seller.header)
      .attach('logo', await pngBuffer(), 'l2.png')
      .expect(first.status);

    expect(t.storage.objects.size).toBe(1);
    const res = await t
      .api()
      .get(`/business/${business.id}/details`)
      .set(seller.header)
      .expect(200);
    expect((res.body as { logoUrl: string }).logoUrl).toMatch(
      /\/images\/logo\//,
    );
    expect(JSON.stringify(res.body)).not.toMatch(/logoKey|base64/);
  });

  it('foto de perfil sai como profilePictureUrl', async () => {
    const user = await t.auth.as('COMMON');

    const res = await t
      .api()
      .patch(`/users/upload-profile-photo/${user.user.id}`)
      .set(user.header)
      .attach('profile-photo', await pngBuffer(), 'eu.png');

    expect(res.status).toBeLessThan(300);
    expect(
      (res.body as { profilePictureUrl: string }).profilePictureUrl,
    ).toMatch(/\/images\/avatar\//);
  });

  it('arquivo que não é imagem → 400 e nada é gravado', async () => {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: seller.seller });
    await t
      .api()
      .patch(`/business/upload-banner/${business.id}`)
      .set(seller.header)
      .attach('banner', Buffer.from('%PDF-1.4 fake'), {
        filename: 'x.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect(t.storage.objects.size).toBe(0);
  });

  it('npm run images:migrate move blobs antigos para o storage (idempotente)', async () => {
    const business = await t.factories.business();
    const png = await pngBuffer();
    await t.dataSource.query('UPDATE tb_business SET logo = $1 WHERE id = $2', [
      png,
      business.id,
    ]);
    await t.dataSource.query(
      'UPDATE tb_business SET banner = $1 WHERE id = $2',
      [Buffer.from('lixo'), business.id],
    );
    const images = t.app.get(ImageService);

    const report = await migrateLegacyImages(t.dataSource, images);

    expect(report.migrated).toBe(1);
    expect(report.failed).toEqual([
      expect.objectContaining({ table: 'tb_business', id: business.id }),
    ]);
    const [row] = await t.sql<{ logo_key: string; logo: Buffer | null }>(
      'SELECT logo_key, logo FROM tb_business WHERE id = $1',
      [business.id],
    );
    expect(row.logo_key).toMatch(/^images\/logo\//);
    expect(row.logo).toBeNull();
    expect((await migrateLegacyImages(t.dataSource, images)).migrated).toBe(0);
  });
});
