/**
 * Dados para o benchmark (npm run bench:seed). Usa as factories dos testes.
 * Banco: BENCH_DATABASE_URL (deve conter "bench" no nome — é apagado).
 */
import { DataSource } from 'typeorm';
import dataSource from '../../src/config/database/data-source';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { StatusPage } from '../../src/pages/entities/StatusPage';
import { runSeeds } from '../../src/database/seeds';
import { Factories } from '../support/factories';

const SITES = Number(process.env.BENCH_SITES ?? 50);
const COMPONENTS_PER_PAGE = 40;
const PRODUCTS_PER_BUSINESS = 30;

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? '';
  if (!/bench/.test(new URL(url).pathname)) {
    throw new Error('Use um banco com "bench" no nome (ele é apagado).');
  }
  const ds: DataSource = await dataSource.initialize();
  try {
    await ds.dropDatabase();
    await ds.runMigrations();
    await runSeeds(ds);
    const f = new Factories(ds);

    for (let s = 0; s < SITES; s++) {
      const business = await f.business({ name: `Loja Bench ${s}` });
      const site = await f.site({
        business,
        slug: `bench-${s}`,
        type: TypeSite.POSTED_PAGE,
      });
      for (let p = 0; p < PRODUCTS_PER_BUSINESS; p++) {
        await f.product({ business, name: `Produto ${s}-${p}` });
      }
      for (const page of [
        site.index,
        await f.page({
          site,
          title: 'Contato',
          slug: 'contato',
          status: StatusPage.VISIBLE,
        }),
      ]) {
        const values = Array.from(
          { length: COMPONENTS_PER_PAGE },
          (_, i) =>
            `(gen_random_uuid(), 'TextBuilder', ${i}, ${i * 20}, '100', '20', $1, '{"text":"bloco ${i}"}')`,
        );
        await ds.query(
          `INSERT INTO component (id, "componentName", x, y, width, height, "pageId", props) VALUES ${values.join(',')}`,
          [page.id],
        );
      }
    }
    console.log(
      `Bench: ${SITES} sites, ${SITES * PRODUCTS_PER_BUSINESS} produtos.`,
    );
  } finally {
    await ds.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
