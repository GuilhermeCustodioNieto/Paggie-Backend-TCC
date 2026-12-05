import { User } from '../../src/user/entities/user.entity';
import { createTestApp, TestApp } from '../support/test-app';

/** Hardening da API: rate limit, headers, CORS, erros e serialização (E0.4, S09, S16, S17, S19). */
describe('Segurança — hardening', () => {
  let t: TestApp;

  beforeAll(async () => {
    process.env.CORS_ORIGINS = 'http://front.paggie.test';
    t = await createTestApp();
  });
  beforeEach(() => t.reset());
  afterAll(async () => {
    delete process.env.CORS_ORIGINS;
    process.env.THROTTLE_ENABLED = 'false';
    await t.close();
  });

  describe('[S19] rate limit em rotas sensíveis', () => {
    beforeEach(() => {
      process.env.THROTTLE_ENABLED = 'true';
    });
    afterEach(() => {
      process.env.THROTTLE_ENABLED = 'false';
    });

    it('login bloqueia após 5 tentativas por minuto', async () => {
      const body = { email: 'x@paggie.test', password: 'errada' };
      for (let i = 0; i < 5; i++) {
        await t.api().post('/users/login').send(body).expect(401);
      }
      await t.api().post('/users/login').send(body).expect(429);
    });

    it('validate-mail não vira spam de e-mail', async () => {
      for (let i = 0; i < 5; i++) {
        await t
          .api()
          .post('/email/validate-mail')
          .send({ email: 'alvo@paggie.test' })
          .expect(200);
      }
      await t
        .api()
        .post('/email/validate-mail')
        .send({ email: 'alvo@paggie.test' })
        .expect(429);
      expect(t.mailer.sentTo('alvo@paggie.test')).toHaveLength(5);
    });
  });

  it('[S19] envia headers de segurança (helmet)', async () => {
    const res = await t.api().get('/plans').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('[S16] CORS só para as origens configuradas e sem credenciais', async () => {
    const allowed = await t
      .api()
      .get('/plans')
      .set('Origin', 'http://front.paggie.test');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'http://front.paggie.test',
    );
    expect(allowed.headers['access-control-allow-credentials']).toBeUndefined();

    const denied = await t
      .api()
      .get('/plans')
      .set('Origin', 'https://evil.test');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('[S17] erro interno não expõe detalhes do banco', async () => {
    // Os :id têm ParseUUIDPipe; o mapeamento do 22P02 do PostgreSQL (caso
    // algum valor escape da validação) está no spec do HttpExceptionFilter.
    for (const path of ['/plans/nao-e-uuid', '/category/x', '/admin/x']) {
      const admin = await t.auth.as('ADMIN');
      const res = await t.api().get(path).set(admin.header).expect(400);
      expect(JSON.stringify(res.body)).not.toMatch(
        /invalid input syntax|QueryFailedError/i,
      );
    }
  });

  it('[S09] nenhuma resposta de usuário traz o hash da senha', async () => {
    const admin = await t.auth.as('ADMIN');
    const seller = await t.factories.seller();
    await t.factories.order({ user: seller.entity });

    for (const path of [
      '/users',
      '/users/dashboard',
      `/users/${seller.entity.id}`,
      '/admin',
      '/sellers',
      `/sellers/${seller.seller.id}`,
      '/orders',
      `/users/filter/email?email=paggie`,
    ]) {
      const res = await t.api().get(path).set(admin.header).expect(200);
      expect(JSON.stringify(res.body)).not.toMatch(/"password"/);
    }

    const stored = await t.dataSource
      .getRepository(User)
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('u.id = :id', { id: seller.entity.id })
      .getOneOrFail();
    expect(stored.password).toContain('.');
  });
});
