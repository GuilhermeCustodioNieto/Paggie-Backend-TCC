import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Status } from '../user/entities/status';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  function make(opts: {
    owner?: { user_id: string; status?: Status } | null;
    conversation?: { id: string; userId: string; businessId: string } | null;
  }) {
    const manager = {
      create: jest.fn((_e: unknown, x: object) => x),
      save: jest.fn((x: object) =>
        Promise.resolve({ id: 'm1', createdAt: new Date(), ...x }),
      ),
      update: jest.fn(),
    };
    const messages = {
      update: jest.fn().mockResolvedValue({ affected: 2 }),
      find: jest.fn().mockResolvedValue([{ id: 'm2' }, { id: 'm1' }]),
    };
    const conversations = {
      findOneBy: jest.fn().mockResolvedValue(opts.conversation ?? null),
    };
    const db = {
      query: jest.fn((sql: string) =>
        Promise.resolve(
          sql.includes('FROM tb_conversations')
            ? []
            : opts.owner
              ? [opts.owner]
              : [],
        ),
      ),
      getRepository: jest.fn((e: { name: string }) =>
        e.name === 'Message' ? messages : conversations,
      ),
      transaction: jest.fn((fn: (m: typeof manager) => unknown) => fn(manager)),
    };
    const events = { emit: jest.fn() };
    return {
      service: new ChatService(db as never, events as never),
      events,
      messages,
      manager,
    };
  }

  const conversation = { id: 'c1', userId: 'cliente', businessId: 'b1' };

  it('não abre conversa com loja inativa nem com a própria loja', async () => {
    await expect(
      make({
        owner: { user_id: 'dono', status: Status.BLOCKED },
      }).service.start('cliente', 'b1'),
    ).rejects.toThrow(NotFoundException);
    await expect(
      make({ owner: { user_id: 'dono', status: Status.ACTIVE } }).service.start(
        'dono',
        'b1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('terceiros não leem nem escrevem na conversa', async () => {
    const { service } = make({ owner: { user_id: 'dono' }, conversation });
    await expect(service.send('intruso', 'c1', 'oi')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      service.messages('intruso', 'c1', { limit: 20 } as never),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enviar grava a mensagem sem espaços e avisa os dois lados', async () => {
    const { service, manager, events } = make({
      owner: { user_id: 'dono' },
      conversation,
    });
    await service.send('cliente', 'c1', '  olá  ');
    expect(manager.create).toHaveBeenCalledWith(expect.anything(), {
      conversationId: 'c1',
      senderId: 'cliente',
      body: 'olá',
    });
    expect(events.emit).toHaveBeenCalledWith(
      ['cliente', 'dono'],
      'message',
      expect.anything(),
    );
  });

  it('mensagem vazia é 400', async () => {
    const { service } = make({ owner: { user_id: 'dono' }, conversation });
    await expect(service.send('dono', 'c1', '   ')).rejects.toThrow(
      'Mensagem vazia',
    );
  });

  it('marcar como lidas avisa só o outro lado', async () => {
    const { service, events } = make({
      owner: { user_id: 'dono' },
      conversation,
    });
    expect(await service.markRead('dono', 'c1')).toEqual({ read: 2 });
    expect(events.emit).toHaveBeenCalledWith(['cliente'], 'read', {
      conversationId: 'c1',
      readerId: 'dono',
    });
  });

  it('mensagens vêm da mais antiga para a mais nova', async () => {
    const { service } = make({ owner: { user_id: 'dono' }, conversation });
    const rows = await service.messages('cliente', 'c1', {
      limit: 20,
    } as never);
    expect(rows.map((m) => m.id)).toEqual(['m1', 'm2']);
  });

  it('conversa inexistente é 404', async () => {
    const { service } = make({ owner: { user_id: 'dono' } });
    await expect(service.markRead('dono', 'x')).rejects.toThrow(
      NotFoundException,
    );
  });
});
