import { createTestApp, TestApp } from '../support/test-app';
import { runSeeds } from '../../src/database/seeds';
import { MIGRATIONS } from '../../src/migrations';
import { OrderStatus } from '../../src/orders/entities/order.entity';

describe('Schema por migrations e seeds (E1.1)', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  it('todas as migrations foram aplicadas e não há diferença com as entidades', async () => {
    const applied = await t.sql<{ name: string }>(
      'SELECT name FROM migrations ORDER BY id',
    );

    expect(applied.map((m) => m.name)).toEqual(MIGRATIONS.map((m) => m.name));

    const pending = await t.dataSource.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('seeds rodaram no boot e são idempotentes', async () => {
    expect(await runSeeds(t.dataSource)).toEqual({
      accessLevels: 0,
      plans: 0,
      categories: expect.any(Number) as number, // categorias são limpas entre testes
    });
    expect(await runSeeds(t.dataSource)).toEqual({
      accessLevels: 0,
      plans: 0,
      categories: 0,
    });
  });

  it('índices nas FKs mais consultadas', async () => {
    const rows = await t.sql<{ tablename: string; indexdef: string }>(
      `SELECT tablename, indexdef FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const indexed = (table: string, column: string) =>
      rows.some(
        (r) =>
          r.tablename === table &&
          // pg só põe aspas em nomes com maiúsculas: (email) ou ("pageId")
          (r.indexdef.includes(`(${column})`) ||
            r.indexdef.includes(`("${column}")`)),
      );

    expect(indexed('tb_users', 'email')).toBe(true);
    expect(indexed('tb_orders', 'user_id')).toBe(true);
    expect(indexed('tb_orders', 'business_id')).toBe(true);
    expect(indexed('order_items', 'order_id')).toBe(true);
    expect(indexed('tb_products', 'businessId')).toBe(true);
    expect(indexed('component', 'pageId')).toBe(true);
    expect(indexed('tb_business', 'seller_id')).toBe(true);
  });

  describe('cascatas no banco, sem deleção manual [B15]', () => {
    it('apagar o usuário vendedor apaga vendedor, negócio, site, páginas e produtos', async () => {
      const { entity: user, seller } = await t.factories.seller();
      const business = await t.factories.business({ seller });
      const site = await t.factories.site({ business });
      const product = await t.factories.product({ business });

      await t.dataSource.query('DELETE FROM tb_users WHERE id = $1', [user.id]);

      const count = async (table: string, id: string) =>
        Number(
          (
            await t.sql<{ n: string }>(
              `SELECT count(*) AS n FROM ${table} WHERE id = $1`,
              [id],
            )
          )[0].n,
        );
      expect(await count('tb_sellers', seller.id)).toBe(0);
      expect(await count('tb_business', business.id)).toBe(0);
      expect(await count('tb_site', site.id)).toBe(0);
      expect(await count('tb_page', site.index.id)).toBe(0);
      expect(await count('tb_products', product.id)).toBe(0);
    });

    it('apagar o negócio leva junto pedidos e produtos já vendidos', async () => {
      const business = await t.factories.business();
      const product = await t.factories.product({ business });
      const order = await t.factories.order({
        business,
        items: [{ product, quantity: 1 }],
      });

      await t.dataSource.query('DELETE FROM tb_business WHERE id = $1', [
        business.id,
      ]);

      const left = await t.sql('SELECT id FROM tb_orders WHERE id = $1', [
        order.id,
      ]);
      expect(left).toHaveLength(0);
    });

    it('produto já vendido não pode ser apagado (409), o pedido fica íntegro', async () => {
      const seller = await t.auth.as('SELLER');
      const business = await t.factories.business({ seller: seller.seller });
      const product = await t.factories.product({ business });
      await t.factories.order({
        business,
        items: [{ product, quantity: 1 }],
        status: OrderStatus.PAID,
      });

      await t
        .api()
        .delete(`/products/${product.id}`)
        .set(seller.header)
        .expect(409);
    });
  });
});
