import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

/** Sala de cada usuário no gateway: recebe tudo que é dele, em todas as abas. */
export const userRoom = (userId: string) => `user:${userId}`;

/**
 * Ponte entre o serviço e o gateway: o REST grava e daqui sai o push.
 * Sem gateway (ex.: testes unitários) os eventos são ignorados.
 */
@Injectable()
export class ChatEvents {
  private server: Server | null = null;

  attach(server: Server) {
    this.server = server;
  }

  emit(userIds: string[], event: string, payload: unknown) {
    if (!this.server || userIds.length === 0) return;
    this.server.to(userIds.map(userRoom)).emit(event, payload);
  }
}
