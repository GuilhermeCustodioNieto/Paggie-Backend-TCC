import { RequestMethod, Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../src/config/security/public.decorator';
import { createTestApp, TestApp } from '../support/test-app';

interface Route {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  isPublic: boolean;
}

const METHODS: Partial<Record<RequestMethod, Route['method']>> = {
  [RequestMethod.GET]: 'get',
  [RequestMethod.POST]: 'post',
  [RequestMethod.PUT]: 'put',
  [RequestMethod.PATCH]: 'patch',
  [RequestMethod.DELETE]: 'delete',
};

const FAKE_UUID = '0b6f3c43-4a0f-4f4b-9a0e-000000000001';

/** Todas as rotas HTTP registradas, lidas dos metadados dos controllers. */
function discoverRoutes(t: TestApp): Route[] {
  const routes: Route[] = [];
  for (const module of t.app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as Type | null;
      if (!controller) continue;
      const base = Reflect.getMetadata(PATH_METADATA, controller) as
        | string
        | string[];
      const classPublic =
        Reflect.getMetadata(IS_PUBLIC_KEY, controller) === true;
      const proto = controller.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const sub = Reflect.getMetadata(PATH_METADATA, handler) as
          | string
          | string[]
          | undefined;
        const verb = Reflect.getMetadata(METHOD_METADATA, handler) as
          | RequestMethod
          | undefined;
        if (sub === undefined || verb === undefined || !METHODS[verb]) continue;
        const join = (a: string, b: string) =>
          `/${[a, b]
            .map((s) => s.replace(/^\/|\/$/g, ''))
            .filter(Boolean)
            .join('/')}`;
        for (const b of [base].flat()) {
          for (const s of [sub].flat()) {
            routes.push({
              method: METHODS[verb],
              path: join(b, s).replace(/:[A-Za-z]+/g, FAKE_UUID),
              isPublic:
                classPublic ||
                Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true,
            });
          }
        }
      }
    }
  }
  return routes;
}

describe('Contrato de todas as rotas (ET.3)', () => {
  let t: TestApp;
  let routes: Route[];

  beforeAll(async () => {
    t = await createTestApp();
    routes = discoverRoutes(t);
  });
  afterAll(() => t.close());

  it('descobre as rotas da API', () => {
    expect(routes.length).toBeGreaterThan(100);
  });

  it('toda rota não pública exige token (401)', async () => {
    const open: string[] = [];
    for (const r of routes.filter((x) => !x.isPublic)) {
      const res = await t.api()[r.method](r.path).send({});
      if (res.status !== 401)
        open.push(`${r.method.toUpperCase()} ${r.path} → ${res.status}`);
    }
    expect(open).toEqual([]);
  });

  it('rotas públicas nunca dão 500 nem expõem senha com dados inexistentes/vazios', async () => {
    const bad: string[] = [];
    for (const r of routes.filter((x) => x.isPublic)) {
      // POSTs públicos com efeito (login, cadastro, webhook) recebem body vazio → 4xx.
      const res = await t.api()[r.method](r.path).send({});
      if (res.status >= 500 || /"password"/.test(res.text)) {
        bad.push(`${r.method.toUpperCase()} ${r.path} → ${res.status}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('nenhuma rota GET autenticada dá 500 para id inexistente (usuário comum e admin)', async () => {
    const user = await t.auth.as('COMMON');
    const admin = await t.auth.as('ADMIN');
    const bad: string[] = [];
    for (const r of routes.filter((x) => !x.isPublic && x.method === 'get')) {
      for (const session of [user, admin]) {
        const res = await t.api().get(r.path).set(session.header);
        if (res.status >= 500 || /"password"/.test(res.text)) {
          bad.push(
            `GET ${r.path} (${session.user.email.split('@')[0]}) → ${res.status}`,
          );
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('escritas autenticadas com body vazio e id inexistente nunca dão 500 (comum e admin)', async () => {
    const user = await t.auth.as('COMMON');
    const admin = await t.auth.as('ADMIN');
    const bad: string[] = [];
    for (const r of routes.filter((x) => !x.isPublic && x.method !== 'get')) {
      for (const session of [user, admin]) {
        const res = await t
          .api()
          [r.method](r.path)
          .set(session.header)
          .send({});
        if (res.status >= 500 || /"password"/.test(res.text)) {
          bad.push(
            `${r.method.toUpperCase()} ${r.path} (${session.user.email.split('@')[0]}) → ${res.status}`,
          );
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('usuário comum nunca recebe 2xx ao escrever em recurso inexistente de outro', async () => {
    // Escopo do próprio usuário e idempotentes por definição.
    const selfScoped = new Set([`DELETE /favorites/${FAKE_UUID}`]);
    const user = await t.auth.as('COMMON');
    const ok: string[] = [];
    for (const r of routes.filter(
      (x) =>
        !x.isPublic &&
        ['patch', 'put', 'delete'].includes(x.method) &&
        x.path.includes(FAKE_UUID),
    )) {
      if (selfScoped.has(`${r.method.toUpperCase()} ${r.path}`)) continue;
      const res = await t.api()[r.method](r.path).set(user.header).send({});
      if (res.status < 300)
        ok.push(`${r.method.toUpperCase()} ${r.path} → ${res.status}`);
    }
    expect(ok).toEqual([]);
  });
});
