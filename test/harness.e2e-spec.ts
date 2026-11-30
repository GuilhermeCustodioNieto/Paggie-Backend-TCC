import { AccessLevel } from '../src/access-level/entities/access-level.entity';
import { Order } from '../src/orders/entities/order.entity';
import { User } from '../src/user/entities/user.entity';
import { createTestApp, TestApp } from './support/test-app';

/**
 * Garante que a própria infraestrutura de testes funciona: API real subindo
 * contra o banco de teste, sessões por papel, factories, limpeza e e-mail fake.
 */
describe('Infraestrutura de testes (harness)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(() => t.reset());

  afterAll(() => t.close());

  it('usa o banco de teste, nunca o de desenvolvimento', async () => {
    const [{ db }] = await t.dataSource.query<{ db: string }[]>(
      'SELECT current_database() AS db',
    );
    expect(db).toBe('paggie_test');
  });

  it('serve rotas públicas com o prefixo /api', async () => {
    const res = await t.api().get('/plans').expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).not.toHaveLength(0);
  });

  it('responde 401 sem token em rota protegida', async () => {
    await t.api().get('/access-level').expect(401);
  });

  it('autentica cada papel pelo login real e aplica @Roles', async () => {
    const common = await t.auth.as('COMMON');
    const seller = await t.auth.as('SELLER');
    const admin = await t.auth.as('ADMIN');

    await t.api().get('/access-level').set(common.header).expect(403);
    await t.api().get('/access-level').set(seller.header).expect(403);
    await t.api().get('/access-level').set(admin.header).expect(200);
    expect(seller.seller.id).toBeDefined();
  });

  it('factories criam o grafo completo de um pedido', async () => {
    const { seller } = await t.factories.seller();
    const business = await t.factories.business({ seller });
    const site = await t.factories.site({ business });
    const product = await t.factories.product({ business, price: 10 });
    const order = await t.factories.order({
      business,
      items: [{ product, quantity: 3 }],
    });

    expect(site.index.slug).toBe('home');
    const saved = await t.dataSource.getRepository(Order).findOneOrFail({
      where: { id: order.id },
      relations: ['items', 'business'],
    });
    expect(saved.business.id).toBe(business.id);
    expect(saved.items).toHaveLength(1);
    expect(Number(saved.totalAmount)).toBe(30);
  });

  it('reset apaga os dados e preserva as tabelas de referência', async () => {
    await t.factories.order();

    await t.reset();

    expect(await t.dataSource.getRepository(User).count()).toBe(0);
    expect(await t.dataSource.getRepository(Order).count()).toBe(0);
    expect(await t.dataSource.getRepository(AccessLevel).count()).toBe(3);
  });

  it('captura e-mails em memória sem enviar nada', async () => {
    const { entity: user } = await t.factories.user();

    await t
      .api()
      .post('/email/forgot-password')
      .send({ email: user.email })
      .expect(200);

    const mail = t.mailer.lastTo(user.email);
    expect(mail).toBeDefined();
    expect(String(mail?.html)).toContain('/reset-password?token=');
  });
});
