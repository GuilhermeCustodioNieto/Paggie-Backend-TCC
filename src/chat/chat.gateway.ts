import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { TokenService } from '../config/security/token.service';
import { ChatEvents, userRoom } from './chat.events';

/**
 * Push do chat. Envio e leitura são pelo REST (mesmas regras, guards e
 * rate limit); o socket só entrega `message` e `read` em tempo real.
 * Autenticação: access token em `auth.token` do handshake.
 * Uma instância só: com várias, usar o adapter Redis do socket.io.
 */
@WebSocketGateway({ namespace: '/chat' })
export class ChatGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly tokens: TokenService,
    private readonly events: ChatEvents,
  ) {}

  afterInit(server: Server) {
    this.events.attach(server);
  }

  async handleConnection(client: Socket) {
    const auth = client.handshake.auth as { token?: unknown } | undefined;
    const raw =
      typeof auth?.token === 'string'
        ? auth.token
        : client.handshake.headers.authorization?.replace(/^Bearer /i, '');
    try {
      if (!raw) throw new Error('sem token');
      const user = this.tokens.verifyAccess(raw);
      if (user.status !== 'ACTIVE') throw new Error('usuário inativo');
      await client.join(userRoom(user.sub));
      client.emit('ready', { userId: user.sub });
    } catch (error) {
      this.logger.debug(`Conexão recusada: ${String(error)}`);
      client.emit('unauthorized', { message: 'Token inválido ou expirado' });
      client.disconnect(true);
    }
  }
}
