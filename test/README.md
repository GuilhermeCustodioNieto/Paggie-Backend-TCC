# Testes do back-end

## Convenção

| Tipo           | Onde                                                   | Como roda                               | Config                    |
| -------------- | ------------------------------------------------------ | --------------------------------------- | ------------------------- |
| **Unitário**   | `src/**/<arquivo>.spec.ts`, ao lado do arquivo testado | dependências mockadas, sem banco        | `jest.config.ts`          |
| **Integração** | `test/**/<assunto>.e2e-spec.ts`                        | HTTP real (supertest) + PostgreSQL real | `test/jest-e2e.config.ts` |

Ao corrigir um bug ou falha de segurança, escreva **primeiro** o teste que a reproduz (deve falhar), depois a correção.

## Comandos

```bash
npm test                 # unitários
npm run test:cov         # unitários + cobertura (coverage/unit)

npm run test:infra:up    # sobe PostgreSQL (porta 15432) e Redis (16379) de teste
npm run test:e2e         # integração (recria o banco paggie_test a cada execução)
npm run test:e2e:cov     # integração + cobertura (coverage/e2e)
npm run test:infra:down  # derruba os containers
```

Os testes **nunca** leem o `.env`: com `NODE_ENV=test` o `ConfigModule` o ignora e as variáveis vêm de
`test/setup/env.ts` (sobrescrevíveis no CI com `TEST_DATABASE_URL` e `TEST_REDIS_URL`).
O `globalSetup` só aceita banco cujo nome contenha `test`.

## Escrevendo um teste de integração

```ts
import { createTestApp, TestApp } from '../support/test-app';

describe('Produtos', () => {
  let t: TestApp;

  beforeAll(async () => (t = await createTestApp()));
  beforeEach(() => t.reset()); // limpa os dados (preserva access levels e planos)
  afterAll(() => t.close());

  it('vendedor não edita produto de outro negócio', async () => {
    const dono = await t.auth.as('SELLER');
    const outro = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: dono.seller });
    const product = await t.factories.product({ business });

    await t
      .api()
      .patch(`/products/${product.id}`)
      .set(outro.header)
      .send({ price: 1 })
      .expect(403);
  });
});
```

- `createTestApp()` sobe o `AppModule` com `configureApp()`, ou seja, guards, pipes, filtro e prefixo `/api` iguais aos de produção.
- `t.api()` é o supertest já com o prefixo: `t.api().get('/plans')` chama `GET /api/plans`.
- `t.auth.as('COMMON' | 'SELLER' | 'ADMIN')` cria o usuário e faz **login pelo endpoint real**; use `.set(session.header)`.
- `t.factories` cria `user`, `admin`, `seller`, `address`, `business`, `site` (com página `home`), `page`, `product`, `order`
  direto no banco, criando as dependências que faltarem.
- `t.sql<T>(texto, params)` roda SQL parametrizado para asserções direto no banco.
- O schema vem das **migrations** (aplicadas pela API ao subir), não de `synchronize`; os seeds de referência também rodam no boot.
- `t.mailer` guarda os e-mails enviados (`t.mailer.lastTo(email)`). Nenhum e-mail sai da máquina.

## Cobertura

Cada config tem um `coverageThreshold` que funciona como **catraca**: ao aumentar a cobertura, suba o piso; nunca o reduza.
As metas finais (≥ 80% em auth, orders, components e site; ≥ 60% global) estão no backlog, item ET.5.

## Pendências conhecidas

- Mock do Mercado Pago → junto com o **E1.2** (o `PaymentsModule` ainda não está no `AppModule`).
