import type { AddressInfo, Server } from 'node:net';
import { io, Socket } from 'socket.io-client';
import { TypeSite } from '../../src/site/entities/TypeSite';
import { Status } from '../../src/user/entities/status';
import { SOCKET_PATH } from '../../src/config/ws-adapter';
import { createTestApp, TestApp } from '../support/test-app';

describe('Chat cliente ↔ loja (P3)', () => {
  let t: TestApp;
  let url: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    t = await createTestApp();
    await t.app.listen(0);
    const server = t.app.getHttpServer() as Server;
    const { port } = server.address() as AddressInfo;
    url = `http://127.0.0.1:${port}/chat`;
  });
  beforeEach(() => t.reset());
  afterEach(() => sockets.splice(0).forEach((s) => s.disconnect()));
  afterAll(() => t.close());

  function connect(token?: string): Promise<Socket> {
    const socket = io(url, {
      path: SOCKET_PATH,
      auth: token ? { token } : {},
      transports: ['websocket'],
      forceNew: true,
    });
    sockets.push(socket);
    return new Promise((resolve, reject) => {
      socket.once('ready', () => resolve(socket));
      socket.once('unauthorized', () => reject(new Error('unauthorized')));
      socket.once('connect_error', reject);
    });
  }

  const next = <T>(socket: Socket, event: string) =>
    new Promise<T>((resolve) => socket.once(event, resolve));

  async function scenario() {
    const seller = await t.auth.as('SELLER');
    const business = await t.factories.business({
      seller: seller.seller,
      status: Status.ACTIVE,
    });
    await t.factories.site({ business, type: TypeSite.POSTED_PAGE });
    const customer = await t.auth.as('COMMON');
    const conv = await t
      .api()
      .post('/chat/conversations')
      .set(customer.header)
      .send({ businessId: business.id })
      .expect(201);
    return {
      seller,
      customer,
      business,
      conversationId: (conv.body as { id: string }).id,
    };
  }

  it('cliente abre conversa (idempotente), envia; vendedor recebe por socket, lê e responde', async () => {
    const { seller, customer, business, conversationId } = await scenario();
    const again = await t
      .api()
      .post('/chat/conversations')
      .set(customer.header)
      .send({ businessId: business.id })
      .expect(201);
    expect((again.body as { id: string }).id).toBe(conversationId);

    const sellerSocket = await connect(seller.token);
    const pushed = next<{ body: string }>(sellerSocket, 'message');
    await t
      .api()
      .post(`/chat/conversations/${conversationId}/messages`)
      .set(customer.header)
      .send({ body: 'Vocês entregam sábado?' })
      .expect(201);
    expect((await pushed).body).toBe('Vocês entregam sábado?');

    const inbox = await t
      .api()
      .get('/chat/conversations')
      .set(seller.header)
      .expect(200);
    expect(inbox.body).toMatchObject([
      {
        id: conversationId,
        role: 'business',
        unread: 1,
        lastMessage: { body: 'Vocês entregam sábado?' },
      },
    ]);

    const customerSocket = await connect(customer.token);
    const readEvent = next<{ conversationId: string }>(customerSocket, 'read');
    await t
      .api()
      .post(`/chat/conversations/${conversationId}/read`)
      .set(seller.header)
      .expect(200, { read: 1 });
    expect((await readEvent).conversationId).toBe(conversationId);

    await t
      .api()
      .post(`/chat/conversations/${conversationId}/messages`)
      .set(seller.header)
      .send({ body: 'Entregamos sim!' })
      .expect(201);
    const history = await t
      .api()
      .get(`/chat/conversations/${conversationId}/messages`)
      .set(customer.header)
      .expect(200);
    expect((history.body as { body: string }[]).map((m) => m.body)).toEqual([
      'Vocês entregam sábado?',
      'Entregamos sim!',
    ]);
  });

  it('long-polling sem barra final (como chega pelo proxy do Next) conecta', async () => {
    const user = await t.auth.as('COMMON');
    const socket = io(url, {
      path: SOCKET_PATH,
      addTrailingSlash: false,
      auth: { token: user.token },
      transports: ['polling'],
      forceNew: true,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('ready', () => resolve());
      socket.once('connect_error', reject);
    });
  });

  it('terceiros não leem nem escrevem; socket sem token é recusado', async () => {
    const { conversationId } = await scenario();
    const intruder = await t.auth.as('COMMON');
    await t
      .api()
      .get(`/chat/conversations/${conversationId}/messages`)
      .set(intruder.header)
      .expect(403);
    await t
      .api()
      .post(`/chat/conversations/${conversationId}/messages`)
      .set(intruder.header)
      .send({ body: 'oi' })
      .expect(403);
    await expect(connect()).rejects.toThrow();
    await expect(connect('token-invalido')).rejects.toThrow();
  });

  it('não conversa com loja bloqueada nem com a própria loja', async () => {
    const seller = await t.auth.as('SELLER');
    const own = await t.factories.business({
      seller: seller.seller,
      status: Status.ACTIVE,
    });
    await t
      .api()
      .post('/chat/conversations')
      .set(seller.header)
      .send({ businessId: own.id })
      .expect(400);
    const blocked = await t.factories.business({ status: Status.BLOCKED });
    const customer = await t.auth.as('COMMON');
    await t
      .api()
      .post('/chat/conversations')
      .set(customer.header)
      .send({ businessId: blocked.id })
      .expect(404);
  });
});
