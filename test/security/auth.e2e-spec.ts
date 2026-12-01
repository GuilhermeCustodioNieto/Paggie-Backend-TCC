import { JwtService } from '@nestjs/jwt';
import { AdminService } from '../../src/admin/admin.service';
import { Admin } from '../../src/admin/entities/admin.entity';
import { Seller } from '../../src/seller/entities/seller.entity';
import { User } from '../../src/user/entities/user.entity';
import { createTestApp, TestApp } from '../support/test-app';

/** Falhas de autenticação/autorização do diagnóstico (S02–S07, S10, S13, S14, S20, B02). */
describe('Segurança — autenticação e contas', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  const resetLink = (html: string) => {
    const match = /reset-password\?token=([^"&\s]+)/.exec(html);
    if (!match) throw new Error('link de reset não encontrado no e-mail');
    return decodeURIComponent(match[1]);
  };

  const codeFrom = (html: string) => {
    const match = />\s*(\d{6})\s*</.exec(html);
    if (!match) throw new Error('código não encontrado no e-mail');
    return match[1];
  };

  describe('[B02] cadeia de guards', () => {
    it('rejeita token com assinatura inválida', async () => {
      const forged = new JwtService().sign(
        { sub: 'x', accessLevel: 'ADMIN', status: 'ACTIVE', typ: 'access' },
        { secret: 'outro-segredo-qualquer-com-32-chars!!' },
      );
      await t
        .api()
        .get('/access-level')
        .set({ Authorization: `Bearer ${forged}` })
        .expect(401);
    });

    it('bloqueia usuário não ACTIVE (StatusGuard) e aplica @Roles', async () => {
      const common = await t.auth.as('COMMON');
      await t.api().get('/access-level').set(common.header).expect(403);

      await t.dataSource
        .getRepository(User)
        .update(common.user.id, { status: 'BLOCKED' });
      // token antigo ainda diz ACTIVE; o refresh relê o banco e é negado
      const login = await t
        .api()
        .post('/users/login')
        .send({ email: common.user.email, password: common.password });
      expect(login.status).toBe(401);
    });
  });

  describe('[S02/S14] recuperação de senha', () => {
    it('a rota antiga que trocava senha só com o UUID não existe mais', async () => {
      const { entity } = await t.factories.user();
      await t
        .api()
        .patch(`/users/${entity.id}/recovery-password`)
        .send({ newPassword: 'hackeado123' })
        .expect(404);
    });

    it('forgot-password responde igual para e-mail existente e inexistente', async () => {
      const { entity } = await t.factories.user();

      const known = await t
        .api()
        .post('/email/forgot-password')
        .send({ email: entity.email })
        .expect(200);
      const unknown = await t
        .api()
        .post('/email/forgot-password')
        .send({ email: 'ninguem@paggie.test' })
        .expect(200);

      expect(known.body).toEqual(unknown.body);
      expect(t.mailer.sentTo(entity.email)).toHaveLength(1);
      expect(t.mailer.sentTo('ninguem@paggie.test')).toHaveLength(0);
    });

    it('reset exige o token do e-mail, que é de uso único e não serve como acesso', async () => {
      const { entity } = await t.factories.user();
      await t
        .api()
        .post('/email/forgot-password')
        .send({ email: entity.email });
      const token = resetLink(String(t.mailer.lastTo(entity.email)?.html));

      // não é um access token
      await t
        .api()
        .get(`/users/${entity.id}`)
        .set({ Authorization: `Bearer ${token}` })
        .expect(401);

      await t
        .api()
        .post('/auth/reset-password')
        .send({ token, newPassword: 'NovaSenha123' })
        .expect(200);

      // uso único
      await t
        .api()
        .post('/auth/reset-password')
        .send({ token, newPassword: 'OutraSenha123' })
        .expect(401);

      await t
        .api()
        .post('/users/login')
        .send({ email: entity.email, password: 'NovaSenha123' })
        .expect(200);
    });

    it('rejeita access token usado como token de reset', async () => {
      const session = await t.auth.as('COMMON');
      await t
        .api()
        .post('/auth/reset-password')
        .send({ token: session.token, newPassword: 'NovaSenha123' })
        .expect(401);
    });
  });

  describe('[S03/S04/S20] administradores', () => {
    it('POST /admin exige ADMIN', async () => {
      const body = {
        name: 'Intruso',
        email: 'intruso@paggie.test',
        password: 'Senha123',
      };
      await t.api().post('/admin').send(body).expect(401);

      const common = await t.auth.as('COMMON');
      await t.api().post('/admin').set(common.header).send(body).expect(403);

      const admin = await t.auth.as('ADMIN');
      const res = await t
        .api()
        .post('/admin')
        .set(admin.header)
        .send(body)
        .expect(201);
      expect(res.body).not.toHaveProperty('password');
    });

    it('troca de senha do admin exige ser o próprio e a senha atual', async () => {
      const admin = await t.auth.as('ADMIN');
      const other = await t.factories.admin();

      await t
        .api()
        .patch(`/admin/${admin.user.id}/reset-password`)
        .send({ newPassword: 'NovaSenha123' })
        .expect(401);

      await t
        .api()
        .patch(`/admin/${other.entity.id}/reset-password`)
        .set(admin.header)
        .send({ password: admin.password, newPassword: 'NovaSenha123' })
        .expect(403);

      await t
        .api()
        .patch(`/admin/${admin.user.id}/reset-password`)
        .set(admin.header)
        .send({ password: 'errada123', newPassword: 'NovaSenha123' })
        .expect(401);

      await t
        .api()
        .patch(`/admin/${admin.user.id}/reset-password`)
        .set(admin.header)
        .send({ password: admin.password, newPassword: 'NovaSenha123' })
        .expect(200);
    });

    it('login de admin tem mensagem única e recusa não-admin', async () => {
      const { entity } = await t.factories.admin();
      const common = await t.factories.user();

      const wrongEmail = await t
        .api()
        .post('/admin/login')
        .send({ email: 'x@paggie.test', password: 'qualquer' })
        .expect(401);
      const wrongPassword = await t
        .api()
        .post('/admin/login')
        .send({ email: entity.email, password: 'errada' })
        .expect(401);
      await t
        .api()
        .post('/admin/login')
        .send({ email: common.entity.email, password: common.password })
        .expect(401);

      const message = (res: { body: unknown }) =>
        (res.body as { message: string }).message;
      expect(message(wrongEmail)).toBe(message(wrongPassword));
    });

    it('cria o primeiro admin a partir do ambiente quando não há nenhum', async () => {
      const service = t.app.get(AdminService);
      process.env.ADMIN_EMAIL = 'root@paggie.test';
      process.env.ADMIN_PASSWORD = 'SenhaRoot123';
      try {
        await service.onApplicationBootstrap();
        await service.onApplicationBootstrap(); // idempotente
      } finally {
        delete process.env.ADMIN_EMAIL;
        delete process.env.ADMIN_PASSWORD;
      }
      expect(await t.dataSource.getRepository(Admin).count()).toBe(1);
      await t.auth.loginAdmin('root@paggie.test', 'SenhaRoot123');
    });
  });

  describe('[S05/S06] virar vendedor', () => {
    it('upgrade exige JWT e promove só o dono do token', async () => {
      const victim = await t.factories.user();
      await t
        .api()
        .post('/sellers/upgrade')
        .send({ email: victim.entity.email, document: '52998224725' })
        .expect(401);

      const session = await t.auth.as('COMMON');
      const res = await t
        .api()
        .post('/sellers/upgrade')
        .set(session.header)
        .send({ document: '529.982.247-25' })
        .expect(200);

      const body = res.body as { accessToken: string; user: { id: string } };
      expect(body.accessToken).toEqual(expect.any(String));
      expect(body.user.id).toBe(session.user.id);
      expect(body.user).not.toHaveProperty('password');
      const seller = await t.dataSource
        .getRepository(Seller)
        .findOne({ where: { user: { id: session.user.id } } });
      expect(seller?.document).toBe('52998224725');

      // o token novo já é de SELLER
      await t
        .api()
        .get(`/business/sellers-business/${seller!.id}`)
        .set({ Authorization: `Bearer ${body.accessToken}` })
        .expect(200);
    });

    it('login-without-password não existe mais', async () => {
      const session = await t.auth.as('COMMON');
      const seller = await t.factories.seller();
      await t
        .api()
        .post('/users/login-without-password')
        .set(session.header)
        .send({ email: seller.entity.email, password: 'x' })
        .expect(404);
    });
  });

  describe('[S07/S10] usuários', () => {
    it('access-level e status só por ADMIN', async () => {
      const session = await t.auth.as('COMMON');
      await t
        .api()
        .patch(`/users/${session.user.id}/access-level/ADMIN`)
        .set(session.header)
        .expect(403);
      await t
        .api()
        .patch(`/users/${session.user.id}/status/ACTIVE`)
        .set(session.header)
        .expect(403);

      const admin = await t.auth.as('ADMIN');
      await t
        .api()
        .patch(`/users/${session.user.id}/access-level/SELLER`)
        .set(admin.header)
        .expect(200);
    });

    it('POST /users exige ADMIN e grava a senha com hash', async () => {
      const body = {
        name: 'Novo',
        email: 'novo@paggie.test',
        password: 'Senha123',
      };
      await t.api().post('/users').send(body).expect(401);

      const admin = await t.auth.as('ADMIN');
      const res = await t
        .api()
        .post('/users')
        .set(admin.header)
        .send(body)
        .expect(201);
      expect(res.body).not.toHaveProperty('password');

      const stored = await t.dataSource
        .getRepository(User)
        .createQueryBuilder('u')
        .addSelect('u.password')
        .where('u.email = :email', { email: body.email })
        .getOneOrFail();
      expect(stored.password).not.toBe(body.password);
      await t.auth.login(body.email, body.password);
    });

    it('não lê nem altera outro usuário; PATCH não troca senha', async () => {
      const me = await t.auth.as('COMMON');
      const other = await t.factories.user();

      await t.api().get(`/users/${other.entity.id}`).set(me.header).expect(403);
      await t
        .api()
        .patch(`/users/${other.entity.id}`)
        .set(me.header)
        .send({ name: 'X' })
        .expect(403);
      await t
        .api()
        .delete(`/users/${other.entity.id}`)
        .set(me.header)
        .expect(403);
      await t
        .api()
        .patch(`/users/${me.user.id}`)
        .set(me.header)
        .send({ password: 'semhash' })
        .expect(400);

      const own = await t
        .api()
        .get(`/users/${me.user.id}`)
        .set(me.header)
        .expect(200);
      expect(own.body).not.toHaveProperty('password');
    });

    it('troca de senha do usuário exige a senha atual e ser o próprio', async () => {
      const me = await t.auth.as('COMMON');
      const other = await t.factories.user();

      await t
        .api()
        .patch(`/users/${other.entity.id}/reset-password`)
        .set(me.header)
        .send({ password: me.password, newPassword: 'NovaSenha123' })
        .expect(403);
      await t
        .api()
        .patch(`/users/${me.user.id}/reset-password`)
        .set(me.header)
        .send({ password: 'errada123', newPassword: 'NovaSenha123' })
        .expect(401);
      await t
        .api()
        .patch(`/users/${me.user.id}/reset-password`)
        .set(me.header)
        .send({ password: me.password, newPassword: 'NovaSenha123' })
        .expect(200);
    });

    it('filtros de usuário não são públicos', async () => {
      await t
        .api()
        .get('/users/filter/email')
        .query({ email: 'a' })
        .expect(401);
    });
  });

  describe('[S13] validação de e-mail', () => {
    const email = 'cadastro@paggie.test';
    const signup = { name: 'Cadastro', email, password: 'Senha123' };

    it('não devolve o código e o cadastro exige e-mail confirmado', async () => {
      const sent = await t
        .api()
        .post('/email/validate-mail')
        .send({ email })
        .expect(200);
      expect(sent.body).not.toHaveProperty('code');

      await t.api().post('/users/signup').send(signup).expect(400);

      await t
        .api()
        .post('/email/confirm-mail')
        .send({ email, code: '000000' })
        .expect(400);

      const code = codeFrom(String(t.mailer.lastTo(email)?.html));
      await t
        .api()
        .post('/email/confirm-mail')
        .send({ email, code })
        .expect(200);

      await t.api().post('/users/signup').send(signup).expect(201);
      await t.auth.login(email, signup.password);

      // a confirmação é consumida pelo cadastro
      await t
        .api()
        .post('/users/signup')
        .send({ ...signup, email: email.toUpperCase() })
        .expect(400);
    });

    it('bloqueia após muitas tentativas erradas', async () => {
      await t.api().post('/email/validate-mail').send({ email });
      const code = codeFrom(String(t.mailer.lastTo(email)?.html));
      for (let i = 0; i < 5; i++) {
        await t
          .api()
          .post('/email/confirm-mail')
          .send({ email, code: code === '111111' ? '222222' : '111111' })
          .expect(400);
      }
      await t
        .api()
        .post('/email/confirm-mail')
        .send({ email, code })
        .expect(400);
    });

    it('email-available informa se o e-mail já está em uso', async () => {
      const { entity } = await t.factories.user();
      const used = await t
        .api()
        .get('/users/email-available')
        .query({ email: entity.email.toUpperCase() })
        .expect(200);
      const free = await t
        .api()
        .get('/users/email-available')
        .query({ email: 'livre@paggie.test' })
        .expect(200);
      expect(used.body).toEqual({ available: false });
      expect(free.body).toEqual({ available: true });
    });
  });

  describe('[S18] tokens', () => {
    it('login devolve refresh token; refresh emite tokens novos e é invalidado pela troca de senha', async () => {
      const { entity, password } = await t.factories.user();
      const login = await t
        .api()
        .post('/users/login')
        .send({ email: entity.email, password })
        .expect(200);
      const { refreshToken, accessToken } = login.body as Record<
        string,
        string
      >;

      const payload = JSON.parse(
        Buffer.from(accessToken.split('.')[1], 'base64url').toString(),
      ) as Record<string, unknown>;
      expect(Object.keys(payload).sort()).toEqual(
        ['accessLevel', 'exp', 'iat', 'status', 'sub', 'typ'].sort(),
      );
      expect(Number(payload.exp) - Number(payload.iat)).toBe(3600);

      // refresh não serve como access token
      await t
        .api()
        .get(`/users/${entity.id}`)
        .set({ Authorization: `Bearer ${refreshToken}` })
        .expect(401);

      const refreshed = await t
        .api()
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(200);
      expect(refreshed.body).toHaveProperty('accessToken');

      await t
        .api()
        .patch(`/users/${entity.id}/reset-password`)
        .set({ Authorization: `Bearer ${accessToken}` })
        .send({ password, newPassword: 'NovaSenha123' })
        .expect(200);

      await t.api().post('/auth/refresh').send({ refreshToken }).expect(401);
    });
  });
});
