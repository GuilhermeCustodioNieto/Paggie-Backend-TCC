import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe.skip('Cart flow (e2e)', () => {
  let app: INestApplication;
  let server: any;

  // Dynamic test data
  const now = Date.now();
  const email = `e2e-${now}@example.com`;
  const password = 'SenhaForte123';

  // Shared state
  let accessToken: string;
  let userId: string;
  let product1: { id: string };
  let product2: { id: string };
  let item1: { id: string };
  let item2: { id: string };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    server = app.getHttpServer();
    jest.setTimeout(60000);
  });

  afterAll(async () => {
    await app.close();
  });

  it('1) signup -> cria usuário e carrinho', async () => {
    const res = await request(server)
      .post('/users/signup')
      .send({
        name: 'E2E Tester',
        email,
        password,
        phone: '+5511999999999',
        birthDate: '2000-01-01',
      })
      .expect(201);

    expect(res.body).toEqual({ success: true });
  });

  it('2) login -> obtém token e userId', async () => {
    const res = await request(server)
      .post('/users/login')
      .send({ email, password })
      .expect(200);

    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('user.id');
    accessToken = res.body.accessToken;
    userId = res.body.user.id;
  });

  it('3) cria dois produtos de catálogo', async () => {
    const p1 = await request(server)
      .post('/products')
      .send({
        descricao: 'Fone gamer',
        preco: 199.9,
        quantidade: 100,
        tipoProduto: ['acessorios'],
        altura: 4.5,
        peso: 0.3,
        largura: 6.0,
      })
      .expect(201);
    const p2 = await request(server)
      .post('/products')
      .send({ descricao: 'Monitor AOC', preco: 1999.9, quantidade: 50 })
      .expect(201);

    expect(p1.body).toHaveProperty('id');
    expect(p2.body).toHaveProperty('id');
    product1 = p1.body;
    product2 = p2.body;
  });

  it('4) adiciona itens no carrinho do usuário', async () => {
    const add1 = await request(server)
      .post('/cart/items')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ userId, productId: product1.id, quantity: 2 })
      .expect(201);
    const add2 = await request(server)
      .post('/cart/items')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ userId, productId: product2.id, quantity: 1 })
      .expect(201);

    expect(add1.body).toHaveProperty('id');
    expect(add2.body).toHaveProperty('id');
    item1 = add1.body;
    item2 = add2.body;
  });

  it('5) visualiza o carrinho por userId com itens e total', async () => {
    const res = await request(server)
      .get(`/cart/user/${userId}`)
      .expect(200);

    expect(res.body).toHaveProperty('cartId');
    expect(res.body).toHaveProperty('items');
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThanOrEqual(2);
    expect(res.body).toHaveProperty('total');
  });

  it('6) atualiza quantidade do primeiro item', async () => {
    const res = await request(server)
      .patch(`/cart/items/${item1.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ quantity: 3 })
      .expect(200);

    expect(res.body.id).toBe(item1.id);
    expect(res.body.quantity).toBe(3);
  });

  it('7) remove o segundo item do carrinho', async () => {
    const res = await request(server)
      .delete(`/cart/items/${item2.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body).toEqual({ deleted: true });
  });

  it('8) finaliza o pedido (checkout) e esvazia o carrinho', async () => {
    const order = await request(server)
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ userId, paymentMethod: 'PIX', totalAmount: 1.0 })
      .expect(201);

    expect(order.body).toHaveProperty('id');
    expect(order.body).toHaveProperty('items');
    expect(Array.isArray(order.body.items)).toBe(true);
    expect(order.body.totalAmount).toBeDefined();

    const after = await request(server)
      .get(`/cart/user/${userId}`)
      .expect(200);
    expect(after.body.items.length).toBe(0);
    expect(Number(after.body.total)).toBeGreaterThanOrEqual(0);
  });
});
