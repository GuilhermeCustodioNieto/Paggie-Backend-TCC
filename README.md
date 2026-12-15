# Paggie — API

API do **Paggie**, construtor de sites com e-commerce para micro e pequenos empreendedores: cada negócio ganha um
site próprio (editor visual), vitrine pública, carrinho, pedidos, chat com clientes e painel de vendas.
Começou como TCC da equipe Somnium (ETEC Cidade Tiradentes, 2025).

O front-end fica em [Paggie-Front-End](https://github.com/GuilhermeCustodioNieto/Paggie-Front-End).

## Stack

NestJS 11 · TypeScript · TypeORM 0.3 · PostgreSQL 17 · Redis (cache/rate limit, opcional) · JWT · socket.io (chat) ·
S3 compatível (R2/MinIO) para imagens · Nodemailer · Mercado Pago (opcional) · Swagger · Jest + supertest.

## Rodando localmente

Requisitos: Node 22+ e Docker.

```bash
npm install
cp .env.example .env          # preencha JWT_SECRET, ADMIN_* e o SMTP
docker compose up -d postgres # banco local (POSTGRES_PORT, padrão 5432)
npm run migration:run
npm run seed                  # planos, níveis de acesso, categorias
npm run start:dev             # http://localhost:3333/api  ·  Swagger em /api-docs
```

O primeiro administrador é criado no boot a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD` (só se ainda não houver nenhum).

## Variáveis de ambiente

São validadas ao subir (`src/config/env.validation.ts`); a lista comentada está em `.env.example`.

| Grupo | Variáveis |
|---|---|
| Servidor | `NODE_ENV`, `APP_PORT`/`PORT`, `TRUST_PROXY`, `SWAGGER_ENABLED`, `CORS_ORIGINS` |
| Banco | `DATABASE_URL` (`postgres://…`), `DB_SSL`, `DB_SLOW_QUERY_MS`; `POSTGRES_*` só para o container local |
| Autenticação | `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `ADMIN_NAME/EMAIL/PASSWORD`, `THROTTLE_ENABLED` |
| E-mail | `SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`, `SITE_HOST` (links dos e-mails) |
| Sites | `HOST`, `SITES_ROOT_DOMAIN` (subdomínios), `FRONT_REVALIDATE_URL` + `REVALIDATE_SECRET` (ISR do front) |
| Imagens | `STORAGE_BUCKET/REGION/ENDPOINT/ACCESS_KEY_ID/SECRET_ACCESS_KEY/PUBLIC_URL/FORCE_PATH_STYLE`, `API_PUBLIC_URL` |
| Cache | `REDIS_URL`, `CACHE_ENABLED`, `CACHE_TTL_SECONDS` — a API funciona com o Redis fora do ar |
| Pagamento | `MP_ACCESS_TOKEN`, `MP_PUBLIC_KEY`, `MP_WEBHOOK_SECRET` — sem eles o checkout é combinado pelo WhatsApp |

Nunca versione `.env`.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run start:dev` | API com reload |
| `npm run build` / `npm run start:prod` | build e execução de produção |
| `npm run lint` | ESLint + Prettier |
| `npm test` / `npm run test:cov` | testes unitários (`src/**/*.spec.ts`) |
| `npm run test:infra:up` / `:down` | PostgreSQL, Redis e Mailpit de teste (`docker-compose.test.yml`) |
| `npm run test:e2e` / `test:e2e:cov` | testes de integração (`test/**/*.e2e-spec.ts`) com pisos de cobertura |
| `npm run e2e:server` | sobe a API de teste na porta 3334 para o Playwright do front |
| `npm run migration:generate -- src/migrations/Nome` | gera migration a partir das entidades |
| `npm run migration:run` / `migration:revert` | aplica / desfaz migrations |
| `npm run seed` | dados de referência (idempotente) |
| `npm run db:docs` | regenera `docs/SCHEMA.md` |
| `npm run images:migrate` | move imagens antigas (`bytea`) para o storage |

Detalhes dos testes (banco descartável, fábricas, autenticação nos testes) em [`test/README.md`](test/README.md).

## Arquitetura

Monólito modular NestJS, um módulo por recurso em `src/` (`business`, `site`, `pages`, `components`, `products`,
`orders`, `cart`, `chat`, `moderation`, `plans`, `payments`, `storage`…).

- **Guards globais**, nesta ordem: rate limit → JWT → status do usuário → papel (`@Roles`). Rotas abertas usam
  `@Public()`; identidade vem sempre do token (`@CurrentUser()`), e a posse de recursos é checada pelo
  `OwnershipService` (404 se não existe, 403 se é de outro).
- **Senhas** com scrypt; `password` nunca sai nas respostas. Refresh token e reset de senha deixam de valer ao trocar a senha.
- **Schema só por migrations** (`src/migrations`); as entidades são a fonte da verdade (`docs/SCHEMA.md`).
- **Sites públicos** renderizados no servidor pelo front; a API avisa o front (`/api/revalidate`) quando algo publicado muda.
- **Planos** limitam páginas, tipos de componente por página e templates (`403 code: PLAN_LIMIT`).
- **Chat** em `/chat/conversations` (REST) + socket.io no namespace `/chat`, path `/api/socket.io`.

## Deploy

Imagem pelo `Dockerfile`; o `docker-entrypoint.sh` roda migrations e seeds no start (desligue com `RUN_MIGRATIONS=false`
quando houver mais de uma instância). Topologia usada: API no Render, PostgreSQL no Neon, Redis no Upstash, imagens no
Cloudflare R2, front na Vercel. CI (GitHub Actions) roda lint, build, testes unitários e de integração com PostgreSQL e Redis.

## Licença

Veja [LICENSE](LICENSE).
