import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

// Este e2e cria um cenário completo para testar o backend de ponta a ponta.
// Ele cria usuários (com/sem endereço), promove alguns a ADMIN e SELLER,
// cria categorias, negócios, produtos, adiciona itens ao carrinho, gera pedidos
// em diferentes status, avaliações e denúncias.

describe('Full seed e2e (povoamento completo do fluxo) [long running]', () => {
  let app: INestApplication;
  let server: any;

  // Controle de tempo maior pois criamos muitos recursos
  jest.setTimeout(180_000);

  // Helpers
  const now = Date.now();
  const email = (name: string) => `e2e-${name}-${now}@paggie.dev`;
  const uniq11 = (prefix: string) => {
    // Gera CPF fictício de 11 dígitos estável por execução
    const base = `${now}`.replace(/\D/g, '');
    const fill = (prefix + base).slice(0, 11);
    return fill.padEnd(11, '0');
  };

  // Tabelas de ids/tokens
  const users: Record<string, { id: string; token: string }> = {};
  const addresses: Record<string, { id: string; userId: string }> = {};
  const sellers: Record<string, { id: string; userId: string }> = {};
  const categories: Record<string, { id: string; name: string }> = {};
  const businesses: Record<string, { id: string; sellerId: string }> = {};
  const products: Record<string, { id: string; businessKey: string }> = {};
  const orders: Record<string, { id: string; userKey: string }> = {};

  const auth = (token?: string) =>
    token ? { Authorization: `Bearer ${token}` } : {};

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('1) cria usuários (5 comuns, 2 sellers, 1 admin candidate)', async () => {
    const payloads = [
      { key: 'userA', name: 'Usuário A', email: email('userA'), password: 'SenhaForte123' },
      { key: 'userB', name: 'Usuário B', email: email('userB'), password: 'SenhaForte123' },
      { key: 'userC', name: 'Usuário C', email: email('userC'), password: 'SenhaForte123' },
      { key: 'userD', name: 'Usuário D', email: email('userD'), password: 'SenhaForte123' },
      { key: 'userE', name: 'Usuário E', email: email('userE'), password: 'SenhaForte123' },
      { key: 'seller1', name: 'Seller One', email: email('seller1'), password: 'SenhaForte123' },
      { key: 'seller2', name: 'Seller Two', email: email('seller2'), password: 'SenhaForte123' },
      { key: 'admin1', name: 'Admin Candidate', email: email('admin1'), password: 'SenhaForte123' },
    ] as const;

    for (const p of payloads) {
      const signup = await request(server)
        .post('/users/signup')
        .send({ name: p.name, email: p.email, password: p.password, birthDate: '1990-01-01' })
        .expect(201);
      expect(signup.body).toEqual({ success: true });

      const login = await request(server)
        .post('/users/login')
        .send({ email: p.email, password: p.password })
        .expect(200);
      users[p.key] = { id: login.body.user.id, token: login.body.accessToken };
    }

    // Promove admin1 para ADMIN (endpoint não é @Public, mas não tem Roles guard específico para este PATCH)
    const resAdmin = await request(server)
      .patch(`/users/${users['admin1'].id}/access-level/ADMIN`)
      .set(auth(users['admin1'].token))
      .expect(200);
    expect(resAdmin.body.accessLevel?.name ?? resAdmin.body.accessLevel).toBe('ADMIN');
  });

  it('2) cria endereços para metade dos usuários', async () => {
    const targets = ['userA', 'userC', 'seller1', 'admin1'];

    for (const key of targets) {
      const u = users[key];
      const addr = await request(server)
        .post('/addresses')
        .set(auth(u.token))
        .send({
          street: 'Rua E2E',
          number: '100',
          city: 'São Paulo',
          state: 'SP',
          zipCode: '01000-000',
          userId: u.id,
        })
        .expect(201);
      addresses[key] = { id: addr.body.id, userId: u.id };
    }
  });

  it('3) cria sellers a partir dos usuários seller1 e seller2', async () => {
    for (const key of ['seller1', 'seller2']) {
      const u = users[key];
      const create = await request(server)
        .post('/sellers')
        .set(auth(u.token))
        .send({ userId: u.id, document: key === 'seller1' ? uniq11('11') : uniq11('22') })
        .expect(201);
      sellers[key] = { id: create.body.id, userId: u.id };
    }
  });

  it('4) cria categorias (via usuário admin)', async () => {
    const admin = users['admin1'];
    const catNames = [`Alimentos-${now}`, `Eletrônicos-${now}`, `Moda-${now}`, `Beleza-${now}`];
    for (const name of catNames) {
      const res = await request(server)
        .post('/category')
        .set(auth(admin.token))
        .send({ name })
        .expect(201);
      categories[name] = { id: res.body.id, name };
    }
  });

  it('5) cria negócios para cada seller e alguns produtos por negócio', async () => {
    // enums como string para atender ao DTO
    const deliveryMethods = ['OWN_DELIVERY', 'PICKUP_IN_STORE'];
    const targetGender = ['MALE', 'FEMALE'];

    // Cada seller recebe 2 negócios
    const sellerKeys = ['seller1', 'seller2'] as const;
    let bizIdx = 1;

    for (const sKey of sellerKeys) {
      for (let i = 0; i < 2; i++) {
        const createBiz = await request(server)
          .post('/business')
          .set(auth(users[sKey].token))
          .send({
            name: `Negocio ${sKey}-${i + 1}`,
            sellerId: sellers[sKey].id,
            addressId: addresses[sKey]?.id, // opcional
            categoriesId: [categories[`Alimentos-${now}`].id, categories[`Eletrônicos-${now}`].id],
            deliveryMethods,
            minimumTargetAge: 18,
            maximumTargetAge: 65,
            targetGender,
          })
          .expect(201);

        const bizKey = `biz${bizIdx++}`;
        businesses[bizKey] = { id: createBiz.body.id, sellerId: sellers[sKey].id };

        // cria 3 produtos por negócio
        for (let p = 1; p <= 3; p++) {
          const pr = await request(server)
            .post('/products')
            .send({
              businessId: createBiz.body.id,
              name: `Product ${bizKey}-${p}`,
              description: `Produto ${bizKey}-${p}`,
              price: 10 * p + (sKey === 'seller2' ? 5 : 0),
              quantity: 100,
              productTypes: ['e2e'],
              height: 10 + p,
              weight: 0.5 + p * 0.1,
              width: 5 + p,
            })
            .expect(201);
          products[`${bizKey}-p${p}`] = { id: pr.body.id, businessKey: bizKey };
        }
      }
    }
  });

  it('6) adiciona itens em carrinhos de alguns usuários', async () => {
    // Vamos usar apenas produtos do biz1 e biz2 para simplificar o pedido (ordem assume um único negócio)
    const uA = users['userA'];
    const uB = users['userB'];
    const uC = users['userC'];

    const addItem = async (uKey: string, prodKey: string, qty: number) => {
      const u = users[uKey];
      const pr = products[prodKey];
      await request(server)
        .post('/cart/items')
        .set(auth(u.token))
        .send({ userId: u.id, productId: pr.id, quantity: qty })
        .expect(201);
    };

    await addItem('userA', 'biz1-p1', 2);
    await addItem('userA', 'biz1-p2', 1);

    await addItem('userB', 'biz2-p1', 1);
    await addItem('userB', 'biz2-p3', 3);

    await addItem('userC', 'biz1-p3', 1);
  });

  it('7) cria pedidos com diferentes status (PIX/Cartão) e esvazia carrinhos', async () => {
    const pm = ['PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'BOLETO'] as const;
    const st = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

    // Garante que userA e userC tenham endereço; userB não tem endereço ainda (vamos criar um básico para pedido)
    if (!addresses['userB']) {
      const u = users['userB'];
      const addr = await request(server)
        .post('/addresses')
        .set(auth(u.token))
        .send({
          street: 'Rua Pedido B',
          city: 'Rio de Janeiro',
          state: 'RJ',
          zipCode: '20000-000',
          userId: u.id,
        })
        .expect(201);
      addresses['userB'] = { id: addr.body.id, userId: u.id };
    }

    const scenarios: Array<{ key: string; userKey: string; addrKey: string; pay: (typeof pm)[number]; status?: (typeof st)[number] }> = [
      { key: 'o1', userKey: 'userA', addrKey: 'userA', pay: 'PIX', status: 'PENDING' },
      { key: 'o2', userKey: 'userB', addrKey: 'userB', pay: 'CREDIT_CARD', status: 'PAID' },
      { key: 'o3', userKey: 'userC', addrKey: 'userC', pay: 'DEBIT_CARD', status: 'SHIPPED' },
    ];

    for (const sc of scenarios) {
      const u = users[sc.userKey];
      const addr = addresses[sc.addrKey];
      const res = await request(server)
        .post('/orders')
        .set(auth(u.token))
        .send({ userId: u.id, addressId: addr.id, paymentMethod: sc.pay, status: sc.status })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(Array.isArray(res.body.items)).toBe(true);
      orders[sc.key] = { id: res.body.id, userKey: sc.userKey };

      // carrinho deste usuário deve estar vazio
      const cartView = await request(server)
        .get(`/cart/user/${u.id}`)
        .expect(200);
      expect(Array.isArray(cartView.body.items)).toBe(true);
      expect(cartView.body.items.length).toBe(0);
    }
  });

  it('8) cria avaliações de negócios por usuários comuns', async () => {
    const bizEntries = Object.entries(businesses);
    const targets = bizEntries.slice(0, Math.min(3, bizEntries.length));

    const valuers = ['userA', 'userB', 'userD'];
    let note = 3;
    for (let i = 0; i < targets.length; i++) {
      const [bizKey, biz] = targets[i];
      const vKey = valuers[i % valuers.length];
      const u = users[vKey];
      const res = await request(server)
        .post('/business-evaluation')
        .set(auth(u.token))
        .send({
          valuerId: u.id,
          businessId: biz.id,
          description: `Avaliação e2e ${bizKey} por ${vKey}`,
          note,
        })
        .expect(201);
      expect(res.body).toHaveProperty('id');
      note = note === 5 ? 4 : note + 1;
    }
  });

  it('9) cria denúncias de negócios por usuários diversos', async () => {
    const bizEntries = Object.entries(businesses);
    const targets = bizEntries.slice(-2); // pega 2 últimos
    const authors = ['userC', 'admin1'];

    for (let i = 0; i < targets.length; i++) {
      const [bizKey, biz] = targets[i];
      const aKey = authors[i % authors.length];
      const u = users[aKey];
      const res = await request(server)
        .post('/business-report')
        .set(auth(u.token))
        .send({
          authorId: u.id,
          businessId: biz.id,
          description: `Denúncia e2e contra ${bizKey}`,
        })
        .expect(201);
      expect(res.body).toHaveProperty('id');
    }
  });

  it('10) sanity checks finais: listas chaves retornam dados', async () => {
    const resUsers = await request(server).get('/users').set(auth(users['admin1'].token)).expect(200);
    expect(Array.isArray(resUsers.body)).toBe(true);

    const resCategories = await request(server).get('/category').set(auth(users['admin1'].token)).expect(200);
    expect(resCategories.body.length).toBeGreaterThanOrEqual(4);

    const resBusinesses = await request(server).get('/business').expect(200);
    expect(resBusinesses.body.length).toBeGreaterThanOrEqual(2);

    const resProducts = await request(server).get('/products').expect(200);
    expect(resProducts.body.length).toBeGreaterThanOrEqual(6);

    const resOrders = await request(server).get('/orders').expect(200);
    expect(resOrders.body.length).toBeGreaterThanOrEqual(1);
  });
});
