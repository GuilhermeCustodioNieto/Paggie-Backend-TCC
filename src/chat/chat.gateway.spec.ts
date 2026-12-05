import type { Socket } from 'socket.io';
import { ChatGateway } from './chat.gateway';
import { ChatEvents } from './chat.events';
import { TokenService } from '../config/security/token.service';

function client(
  auth: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  return {
    handshake: { auth, headers },
    join: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
  } as unknown as Socket & {
    join: jest.Mock;
    emit: jest.Mock;
    disconnect: jest.Mock;
  };
}

describe('ChatGateway.handleConnection', () => {
  const verifyAccess = jest.fn();
  const gateway = new ChatGateway(
    { verifyAccess } as unknown as TokenService,
    new ChatEvents(),
  );
  beforeEach(() => verifyAccess.mockReset());

  it('token válido entra na sala do usuário', async () => {
    verifyAccess.mockReturnValue({ sub: 'u1', status: 'ACTIVE' });
    const c = client({ token: 'abc' });
    await gateway.handleConnection(c);
    expect(c.join).toHaveBeenCalledWith('user:u1');
    expect(c.disconnect).not.toHaveBeenCalled();
  });

  it('aceita Authorization: Bearer no handshake', async () => {
    verifyAccess.mockReturnValue({ sub: 'u2', status: 'ACTIVE' });
    const c = client({}, { authorization: 'Bearer xyz' });
    await gateway.handleConnection(c);
    expect(verifyAccess).toHaveBeenCalledWith('xyz');
  });

  it.each([
    ['sem token', {}, undefined],
    ['token inválido', { token: 'x' }, new Error('bad')],
    ['usuário bloqueado', { token: 'x' }, { sub: 'u', status: 'BLOCKED' }],
  ])('%s → desconecta', async (_n, auth, result) => {
    if (result instanceof Error)
      verifyAccess.mockImplementation(() => {
        throw result;
      });
    else verifyAccess.mockReturnValue(result);
    const c = client(auth);
    await gateway.handleConnection(c);
    expect(c.join).not.toHaveBeenCalled();
    expect(c.disconnect).toHaveBeenCalledWith(true);
  });
});
