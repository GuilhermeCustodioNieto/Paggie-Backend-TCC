import { randomUUID } from 'crypto';
import { Cart } from '../../src/cart/entities/cart.entity';
import { Order, OrderStatus } from '../../src/orders/entities/order.entity';
import { Product } from '../../src/products/entities/product.entity';
import { Session } from '../support/auth';
import { createTestApp, TestApp } from '../support/test-app';

type AnySession = Pick<Session, 'header'>;

/**
 * Matriz de autorização (S11, S12, S15): para cada recurso, anônimo ×
 * outro usuário × dono × ADMIN, e o que continua público na vitrine.
 */
describe('Segurança — dono do recurso', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(() => t.reset());
  afterAll(() => t.close());

  /** Vendedor com negócio, site, página e produto próprios. */
  async function sellerWithStore() {
    const session = await t.auth.as('SELLER');
    const business = await t.factories.business({ seller: session.seller });
    const site = await t.factories.site({ business });
    const page = await t.factories.page({ site });
    const product = await t.factories.product({ business });
    return { session, business, site, page, product };
  }

  type Method = 'get' | 'patch' | 'delete';
  const call = (method: Method, path: string, who?: AnySession, body = {}) => {
    const req = t.api()[method](path);
    if (who) req.set(who.header);
    return method === 'get' ? req : req.send(body);
  };

  /** anônimo 401, intruso 403, inexistente 404, dono e ADMIN passam. */
  async function expectOwnerOnly(
    method: Method,
    path: (id: string) => string,
    id: string,
    owner: AnySession,
    body: object = {},
    okStatus = 200,
  ) {
    const intruder = await t.auth.as('SELLER');
    const admin = await t.auth.as('ADMIN');

    await call(method, path(id), undefined, body).expect(401);
    await call(method, path(id), intruder, body).expect(403);
    await call(method, path(randomUUID()), owner, body).expect(404);
    await call(method, path(id), owner, body).expect(okStatus);
    if (method !== 'delete') {
      await call(method, path(id), admin, body).expect(okStatus);
    }
  }

  describe('negócio, site, páginas, produtos (S11/S12)', () => {
    it('negócio: editar e apagar só o dono', async () => {
      const { session, business } = await sellerWithStore();
      await expectOwnerOnly(
        'patch',
        (id) => `/business/${id}`,
        business.id,
        session,
        { name: 'Novo nome' },
      );
      await expectOwnerOnly(
        'delete',
        (id) => `/business/${id}`,
        business.id,
        session,
        {},
        204,
      );
    });

    it('negócio: vendedor cria sempre para si e não altera o status', async () => {
      const { session, business } = await sellerWithStore();
      const victim = await t.factories.seller();
      const category = await t.dataSource.query<{ id: string }[]>(
        `INSERT INTO tb_category (name) VALUES ('Teste') RETURNING id`,
      );

      const res = await t
        .api()
        .post('/business')
        .set(session.header)
        .send({
          name: 'Loja',
          description: 'desc',
          sellerId: victim.seller.id,
          categoriesId: [category[0].id],
          deliveryMethods: ['POST'],
          minimumTargetAge: 18,
          maximumTargetAge: 60,
          targetGender: ['PREFER_NOT_SAY'],
        });
      expect(res.status).toBe(201);
      const owner = await t.dataSource.query<{ seller_id: string }[]>(
        'SELECT seller_id FROM tb_business WHERE id = $1',
        [(res.body as { id: string }).id],
      );
      expect(owner[0].seller_id).toBe(session.seller.id);

      await t
        .api()
        .patch(`/business/${business.id}`)
        .set(session.header)
        .send({ status: 'ACTIVE' })
        .expect(403);
    });

    it('negócios de um vendedor: só o próprio', async () => {
      const { session } = await sellerWithStore();
      await expectOwnerOnly(
        'get',
        (id) => `/business/sellers-business/${id}`,
        session.seller.id,
        session,
      );
    });

    it('site: leitura de edição, alteração e remoção só do dono; render público continua aberto', async () => {
      const { session, site } = await sellerWithStore();
      await expectOwnerOnly('get', (id) => `/site/${id}`, site.id, session);
      await expectOwnerOnly('patch', (id) => `/site/${id}`, site.id, session, {
        type: 'RASCUNHO',
      });
      // Render público só mostra site publicado (o PATCH acima o deixou rascunho).
      await t.api().get(`/site/public/${site.slug}`).expect(404);
      await t
        .api()
        .patch(`/site/${site.id}`)
        .set(session.header)
        .send({ type: 'PAGINA_POSTADA' })
        .expect(200);
      await t.api().get(`/site/public/${site.slug}`).expect(200);
    });

    it('páginas: rascunhos não são públicos e só o dono lista/edita', async () => {
      const { session, site, page } = await sellerWithStore();
      await t.api().get('/pages').expect(401);
      await t.api().get(`/pages/${page.id}`).expect(401);

      const intruder = await t.auth.as('SELLER');
      await t
        .api()
        .get('/pages')
        .query({ siteId: site.id })
        .set(intruder.header)
        .expect(403);
      await t.api().get('/pages').set(intruder.header).expect(403);

      const own = await t
        .api()
        .get('/pages')
        .query({ siteId: site.id })
        .set(session.header)
        .expect(200);
      expect((own.body as { id: string }[]).map((p) => p.id)).toContain(
        page.id,
      );

      await expectOwnerOnly('get', (id) => `/pages/${id}`, page.id, session);
      await expectOwnerOnly('patch', (id) => `/pages/${id}`, page.id, session, {
        title: 'Nova',
      });
    });

    it('produto: vitrine pública; criar exige dono do negócio', async () => {
      const { session, business, product } = await sellerWithStore();
      await t.api().get(`/products/${product.id}`).expect(200);
      await t.api().get('/products').expect(200);

      const body = {
        businessId: business.id,
        name: 'Pão',
        description: 'Francês',
        price: '1.5',
        quantity: '10',
      };
      await t.api().post('/products').send(body).expect(401);

      const intruder = await t.auth.as('SELLER');
      await t
        .api()
        .post('/products')
        .set(intruder.header)
        .send(body)
        .expect(403);

      const created = await t
        .api()
        .post('/products')
        .set(session.header)
        .field('businessId', body.businessId)
        .field('name', body.name)
        .field('description', body.description)
        .field('price', body.price)
        .field('quantity', body.quantity)
        .expect(201);
      expect(Number((created.body as { price: number }).price)).toBe(1.5);
    });

    it('produto: editar/apagar só o dono e não troca de negócio', async () => {
      const { session, product } = await sellerWithStore();
      await expectOwnerOnly(
        'patch',
        (id) => `/products/${id}`,
        product.id,
        session,
        { name: 'Outro' },
      );
      const other = await t.factories.business();
      await t
        .api()
        .patch(`/products/${product.id}`)
        .set(session.header)
        .send({ businessId: other.id })
        .expect(400);
      await expectOwnerOnly(
        'delete',
        (id) => `/products/${id}`,
        product.id,
        session,
        {},
        204,
      );
    });

    it('upload de imagem recusa arquivo que não é imagem (S19)', async () => {
      const { session, business } = await sellerWithStore();
      await t
        .api()
        .patch(`/business/upload-logo/${business.id}`)
        .set(session.header)
        .attach('logo', Buffer.from('<script>'), {
          filename: 'x.html',
          contentType: 'text/html',
        })
        .expect(400);
    });
  });

  describe('dados pessoais (S12)', () => {
    it('endereços: cria para si; ler, editar e apagar só o dono', async () => {
      const me = await t.auth.as('COMMON');
      const victim = await t.factories.user();

      const created = await t
        .api()
        .post('/addresses')
        .set(me.header)
        .send({
          street: 'Rua A',
          city: 'SP',
          state: 'SP',
          zipCode: '01001000',
          userId: victim.entity.id,
        })
        .expect(201);
      const addressId = (created.body as { id: string }).id;
      const mine = await t
        .api()
        .get(`/addresses/user/${me.user.id}`)
        .set(me.header)
        .expect(200);
      expect((mine.body as { id: string }[]).map((a) => a.id)).toContain(
        addressId,
      );

      await t
        .api()
        .get(`/addresses/user/${victim.entity.id}`)
        .set(me.header)
        .expect(403);
      await expectOwnerOnly(
        'patch',
        (id) => `/addresses/${id}`,
        addressId,
        me,
        { city: 'Rio' },
      );
    });

    it('endereço: id no body não redireciona a escrita', async () => {
      const me = await t.auth.as('COMMON');
      const mine = await t.factories.address({ user: me.user });
      const victim = await t.factories.user();
      const theirs = await t.factories.address({ user: victim.entity });

      await t
        .api()
        .patch(`/addresses/${mine.id}`)
        .set(me.header)
        .send({ id: theirs.id, city: 'Hackeada' })
        .expect(200);
      const [row] = await t.dataSource.query<{ city: string }[]>(
        'SELECT city FROM tb_address WHERE id = $1',
        [theirs.id],
      );
      expect(row.city).not.toBe('Hackeada');
    });

    it('usuário não adota endereço alheio via PATCH /users/:id', async () => {
      const me = await t.auth.as('COMMON');
      const victim = await t.factories.user();
      const theirs = await t.factories.address({ user: victim.entity });
      await t
        .api()
        .patch(`/users/${me.user.id}`)
        .set(me.header)
        .send({ addresses: [{ id: theirs.id, city: 'X' }] })
        .expect(403);
    });

    it('carrinho: só o dono vê; itens vão sempre para o carrinho do token', async () => {
      const me = await t.auth.as('COMMON');
      const victim = await t.factories.user();
      const product = await t.factories.product();

      await t.api().get(`/cart/user/${victim.entity.id}`).expect(401);
      await t
        .api()
        .get(`/cart/user/${victim.entity.id}`)
        .set(me.header)
        .expect(403);
      await t.api().get(`/cart/user/${me.user.id}`).set(me.header).expect(200);

      const item = await t
        .api()
        .post('/cart-items')
        .set(me.header)
        .send({ userId: victim.entity.id, productId: product.id, quantity: 1 })
        .expect(201);
      const itemId = (item.body as { id: string }).id;

      const victimCart = await t.dataSource.getRepository(Cart).findOne({
        where: { user: { id: victim.entity.id } },
        relations: ['items'],
      });
      expect(victimCart?.items ?? []).toHaveLength(0);

      await expectOwnerOnly('patch', (id) => `/cart-items/${id}`, itemId, me, {
        quantity: 3,
      });
    });

    it('frete do carrinho não é definido pelo cliente (S15)', async () => {
      const me = await t.auth.as('COMMON');
      const cart = await t.dataSource
        .getRepository(Cart)
        .findOneOrFail({ where: { user: { id: me.user.id } } });
      await t
        .api()
        .patch(`/cart/${cart.id}`)
        .set(me.header)
        .send({ freight: 0 })
        .expect(403);
    });
  });

  describe('pedidos (S09/S12/S15)', () => {
    async function buyerWithCart() {
      const buyer = await t.auth.as('COMMON');
      const store = await sellerWithStore();
      const address = await t.factories.address({ user: buyer.user });
      await t
        .api()
        .post('/cart-items')
        .set(buyer.header)
        .send({ productId: store.product.id, quantity: 2 })
        .expect(201);
      return { buyer, store, address };
    }

    it('pedido nasce PENDING mesmo que o cliente mande outro status', async () => {
      const { buyer, address } = await buyerWithCart();
      await t
        .api()
        .post('/orders')
        .set(buyer.header)
        .send({
          addressId: address.id,
          paymentMethod: 'TO_ARRANGE',
          status: 'PAID',
        })
        .expect(400);

      const res = await t
        .api()
        .post('/orders')
        .set(buyer.header)
        .send({ addressId: address.id, paymentMethod: 'TO_ARRANGE' })
        .expect(201);
      const [order] = (res.body as { orders: Order[] }).orders;
      expect(order.status).toBe(OrderStatus.PENDING);
      expect(order.user).toEqual({
        id: buyer.user.id,
        name: buyer.user.name,
        email: buyer.user.email,
      });
    });

    it('pedido não usa endereço de outra pessoa', async () => {
      const { buyer } = await buyerWithCart();
      const victim = await t.factories.user();
      const theirs = await t.factories.address({ user: victim.entity });
      await t
        .api()
        .post('/orders')
        .set(buyer.header)
        .send({ addressId: theirs.id, paymentMethod: 'TO_ARRANGE' })
        .expect(404);
    });

    it('listagem não é pública e mostra só pedidos do comprador ou do vendedor', async () => {
      const { buyer, store } = await buyerWithCart();
      const other = await t.factories.order();
      const mine = await t.factories.order({
        user: buyer.user,
        business: store.business,
      });

      await t.api().get('/orders').expect(401);

      for (const viewer of [buyer, store.session]) {
        const res = await t.api().get('/orders').set(viewer.header).expect(200);
        const ids = (res.body as { items: Order[] }).items.map((o) => o.id);
        expect(ids).toEqual([mine.id]);
        expect(JSON.stringify(res.body)).not.toContain('password');
      }

      const admin = await t.auth.as('ADMIN');
      const all = await t.api().get('/orders').set(admin.header).expect(200);
      expect(
        (all.body as { items: Order[] }).items.map((o) => o.id).sort(),
      ).toEqual([mine.id, other.id].sort());
    });

    it('comprador e vendedor leem o pedido; só vendedor/ADMIN mudam status', async () => {
      const { buyer, store } = await buyerWithCart();
      const order = await t.factories.order({
        user: buyer.user,
        business: store.business,
      });
      const intruder = await t.auth.as('COMMON');

      await t.api().get(`/orders/${order.id}`).set(buyer.header).expect(200);
      await t
        .api()
        .get(`/orders/${order.id}`)
        .set(store.session.header)
        .expect(200);
      await t.api().get(`/orders/${order.id}`).set(intruder.header).expect(403);

      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(buyer.header)
        .send({ status: 'PAID' })
        .expect(403);
      await t
        .api()
        .patch(`/orders/${order.id}`)
        .set(store.session.header)
        .send({ status: 'PAID' })
        .expect(200);
      await t
        .api()
        .delete(`/orders/${order.id}`)
        .set(store.session.header)
        .expect(403);
    });

    it('order-item e estatísticas não são públicos', async () => {
      await t.api().get('/order-item').expect(401);
      await t.api().get('/orders/stats/total-sales').expect(401);
      const common = await t.auth.as('COMMON');
      await t.api().get('/order-item').set(common.header).expect(403);
      await t
        .api()
        .get('/orders/stats/sales-by-seller')
        .set(common.header)
        .expect(403);
    });
  });

  describe('conteúdo e moderação', () => {
    it('categorias e depoimentos: leitura pública, escrita só ADMIN', async () => {
      const common = await t.auth.as('COMMON');
      await t.api().get('/category').expect(200);
      await t.api().get('/paggie-reviews').expect(200);
      await t
        .api()
        .post('/category')
        .set(common.header)
        .send({ name: 'X' })
        .expect(403);
      await t
        .api()
        .post('/paggie-reviews')
        .set(common.header)
        .send({ text: 'x', reviewerName: 'x', reviewerJob: 'x' })
        .expect(403);
    });

    it('denúncias: autor vem do token; listagem só ADMIN', async () => {
      const me = await t.auth.as('COMMON');
      const victim = await t.factories.user();
      const business = await t.factories.business();

      await t
        .api()
        .post('/business-report')
        .set(me.header)
        .send({
          authorId: victim.entity.id,
          businessId: business.id,
          description: 'Golpe',
        })
        .expect(201);
      const rows = await t.dataSource.query<{ authorId: string }[]>(
        'SELECT "authorId" FROM "business-report"',
      );
      expect(rows).toEqual([{ authorId: me.user.id }]);
      await t.api().get('/business-report').set(me.header).expect(403);
      await t.api().get('/report').expect(401);
    });

    it('produtos não podem ser criados com campos de outro registro', async () => {
      const { session, business, product } = await sellerWithStore();
      await t
        .api()
        .post('/products')
        .set(session.header)
        .send({
          id: product.id,
          businessId: business.id,
          name: 'Sobrescreve',
          description: 'x',
          price: 1,
        })
        .expect(400);
      const kept = await t.dataSource
        .getRepository(Product)
        .findOneByOrFail({ id: product.id });
      expect(kept.name).not.toBe('Sobrescreve');
    });
  });
});
