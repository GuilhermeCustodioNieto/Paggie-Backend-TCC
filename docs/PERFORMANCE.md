# Performance e cache (E1.6)

Ordem seguida: **medir → corrigir a causa → cachear** (CLAUDE.md, regra 9).

## Como medir

```bash
npm run test:infra:up                                    # Postgres + Redis de teste
DATABASE_URL=postgres://paggie:paggie_test@localhost:15432/paggie_bench \
  NODE_ENV=test npm run bench:seed                       # 50 sites publicados, 1500 produtos
# suba a API apontando para paggie_bench (CACHE_ENABLED=false para o baseline)
BENCH_URL=http://localhost:3333/api npm run bench        # autocannon, 20 conexões, 10 s por rota
```

Cada site tem 2 páginas de 40 componentes; cada negócio, 30 produtos. Máquina de desenvolvimento
(Windows, Postgres e Redis em Docker), uma instância da API em modo produção.

## Causas corrigidas antes do cache

| Causa | Correção |
|---|---|
| Imagens em base64 dentro do JSON (listagens de MBs) [B12] | storage S3/R2, só URLs na resposta (E1.5) |
| Listagens sem paginação [B11] | `PaginationQueryDto` + `{ items, total, page, limit, totalPages }` |
| Render público carregava todas as relações e fazia `SELECT DISTINCT` extra por `findOne` com joins | `find` sem LIMIT + páginas e componentes em consultas próprias |
| `site.findAll` trazia páginas e componentes de todos os sites | lista paginada só com colunas do painel |
| `/plans` (pública) carregava todos os vendedores | sem relação |
| Contagens do dashboard em série | `Promise.all` + cache de 30 s |
| Sem índices em FKs/e-mail/slug | migration inicial (E1.1) |

## Resultado

Antes do cache (consultas já corrigidas, `CACHE_ENABLED=false`):

| Endpoint | req/s | p50 (ms) | p97.5 (ms) | p99 (ms) | erros |
|---|---:|---:|---:|---:|---:|
| Site público (home) | 115 | 163 | 288 | 341 | 0 |
| Site público (página) | 147 | 127 | 188 | 194 | 0 |
| Produtos do negócio | 202 | 91 | 147 | 184 | 0 |
| Categorias | 581 | 33 | 48 | 51 | 0 |
| Planos | 622 | 31 | 45 | 49 | 0 |
| Sitemap (sites publicados) | 162 | 119 | 198 | 203 | 0 |

Com cache Redis (`CACHE_ENABLED=true`, leitura quente):

| Endpoint | req/s | p50 (ms) | p97.5 (ms) | p99 (ms) | erros |
|---|---:|---:|---:|---:|---:|
| Site público (home) | 398 | 46 | 79 | 109 | 0 |
| Site público (página) | 391 | 44 | 86 | 101 | 0 |
| Produtos do negócio | 668 | 28 | 44 | 50 | 0 |
| Categorias | 963 | 20 | 37 | 42 | 0 |
| Planos | 1230 | 14 | 29 | 33 | 0 |
| Sitemap (sites publicados) | 848 | 21 | 35 | 42 | 0 |

Ganho de **3–5×** em req/s e queda do p50 do site público de ~160 ms para ~45 ms (sob 20 conexões
simultâneas). A primeira consulta ao render público antes da correção das consultas fazia 106 req/s.

## Desenho do cache

- `CacheService.getOrSet(grupo, partes, ttl, load)` — cache-aside sobre `@nestjs/cache-manager` + Keyv/Redis.
- Chaves `paggie:v1:<grupo>:g<geração>:<partes>`; **invalidar = trocar a geração do grupo** (sem SCAN/KEYS).
  Grupos em `src/cache/cache-keys.ts`.
- `ContentInvalidator` resolve site/negócio a partir de página, componente e produto e invalida
  render, vitrine e produtos. Chamado em toda escrita: componentes (bulk e avulsos), dados de componente,
  páginas, site (tipo, slug, remoção), negócio (dados, logo, banner, remoção), produtos (CRUD e imagens),
  pedidos (baixa e devolução de estoque) e reembolso do Mercado Pago.

| Dado | TTL | Invalidação |
|---|---|---|
| Render público (slug → id e página) | 600 s | qualquer edição do site/páginas/componentes/negócio/produtos exibidos |
| Sites publicados (sitemap) | 600 s | publicar/despublicar, slug |
| Produtos do negócio e detalhe | 120 s | CRUD de produto, imagens, compra, cancelamento |
| Categorias, planos, depoimentos | 3600 s | escrita do admin |
| Dashboard admin | 30 s | — (só TTL) |

- **Nunca** vai para o cache: senha, tokens, respostas com dado pessoal (pedidos, carrinho, perfil).
- **Redis fora do ar**: o cliente não enfileira comandos; `CacheService` nem consulta o cache quando o
  cliente não está pronto (sem esperar timeout) e o rate limit conta em memória. `/api/health` fica
  `degraded`. Invalidações perdidas nesse período são limitadas pelo TTL.
- Rate limit (`@nestjs/throttler`) com store no Redis (`RedisThrottlerStorage`, script Lua atômico).
- Códigos de validação de e-mail e tokens de reset **continuam no Postgres/JWT**: no Redis, um Redis fora
  do ar impediria cadastro e recuperação de senha, o que contraria a regra de degradação.
- Taxa de acerto: `CacheService.stats()` (hits, misses, errors, hitRate).
