/**
 * Benchmark dos endpoints quentes (npm run bench). Alvo: BENCH_URL
 * (padrão http://localhost:3333/api), dados de `npm run bench:seed`.
 * Saída: tabela markdown para colar em docs/PERFORMANCE.md.
 */
import autocannon from 'autocannon';

const BASE = process.env.BENCH_URL ?? 'http://localhost:3333/api';
const DURATION = Number(process.env.BENCH_SECONDS ?? 10);
const CONNECTIONS = Number(process.env.BENCH_CONNECTIONS ?? 20);

async function firstBusinessId(): Promise<string> {
  const res = await fetch(`${BASE}/site/public/bench-0`);
  const body = (await res.json()) as { site: { business: { id: string } } };
  return body.site.business.id;
}

async function main(): Promise<void> {
  const businessId = await firstBusinessId();
  const targets: [string, string][] = [
    ['Site público (home)', '/site/public/bench-0'],
    ['Site público (página)', '/site/public/bench-1/contato'],
    ['Produtos do negócio', `/products?businessId=${businessId}&limit=20`],
    ['Categorias', '/category'],
    ['Planos', '/plans'],
    ['Sitemap (sites publicados)', '/site/public/published'],
  ];

  console.log(
    `| Endpoint | req/s | p50 (ms) | p97.5 (ms) | p99 (ms) | erros |`,
  );
  console.log(`|---|---:|---:|---:|---:|---:|`);
  for (const [name, path] of targets) {
    const result = await autocannon({
      url: `${BASE}${path}`,
      connections: CONNECTIONS,
      duration: DURATION,
    });
    const errors = result.errors + result.non2xx;
    console.log(
      `| ${name} | ${result.requests.average.toFixed(0)} | ${result.latency.p50} | ${result.latency.p97_5} | ${result.latency.p99} | ${errors} |`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
