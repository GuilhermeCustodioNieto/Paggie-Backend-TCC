import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull, LessThan, Not } from 'typeorm';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { ChatEvents } from './chat.events';
import { MessagesQueryDto } from './dto/chat.dto';
import { Status } from '../user/entities/status';

export interface ConversationSummary {
  id: string;
  /** Do ponto de vista de quem pede: cliente ou loja. */
  role: 'customer' | 'business';
  business: { id: string; name: string };
  customer: { id: string; name: string };
  lastMessage: { body: string; senderId: string; createdAt: Date } | null;
  unread: number;
}

interface Participants {
  conversation: Conversation;
  customerId: string;
  sellerUserId: string;
}

/** Chat cliente ↔ loja. Só os dois lados leem; o admin não lê conversas. */
@Injectable()
export class ChatService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly events: ChatEvents,
  ) {}

  /** Abre (ou devolve) a conversa do usuário com a loja. */
  async start(
    userId: string,
    businessId: string,
  ): Promise<ConversationSummary> {
    const [owner] = await this.db.query<{ user_id: string; status: Status }[]>(
      `SELECT se.user_id, b.status FROM tb_business b
         JOIN tb_sellers se ON se.id = b.seller_id WHERE b.id = $1`,
      [businessId],
    );
    if (!owner || owner.status !== Status.ACTIVE) {
      throw new NotFoundException('Negócio não encontrado');
    }
    if (owner.user_id === userId) {
      throw new BadRequestException(
        'Você não pode conversar com a própria loja',
      );
    }
    await this.db
      .getRepository(Conversation)
      .createQueryBuilder()
      .insert()
      .values({ userId, businessId })
      .orIgnore()
      .execute();
    const conversation = await this.db
      .getRepository(Conversation)
      .findOneByOrFail({ userId, businessId });
    return (await this.summaries(userId, [conversation.id]))[0];
  }

  /** Conversas como cliente e como dono de loja, mais recentes primeiro. */
  list(userId: string): Promise<ConversationSummary[]> {
    return this.summaries(userId);
  }

  async messages(
    userId: string,
    conversationId: string,
    query: MessagesQueryDto,
  ) {
    await this.participants(userId, conversationId);
    const rows = await this.db.getRepository(Message).find({
      where: {
        conversationId,
        ...(query.before ? { createdAt: LessThan(query.before) } : {}),
      },
      order: { createdAt: 'DESC' },
      take: query.limit,
    });
    // Mais antigas primeiro, como o chat exibe; `before` da próxima página = rows[0].
    return rows.reverse();
  }

  async send(
    userId: string,
    conversationId: string,
    body: string,
  ): Promise<Message> {
    const { customerId, sellerUserId } = await this.participants(
      userId,
      conversationId,
    );
    const text = body.trim();
    if (!text) throw new BadRequestException('Mensagem vazia');
    const message = await this.db.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(Message, {
          conversationId,
          senderId: userId,
          body: text,
        }),
      );
      await manager.update(Conversation, conversationId, {
        lastMessageAt: saved.createdAt,
      });
      return saved;
    });
    this.events.emit([customerId, sellerUserId], 'message', message);
    return message;
  }

  /** Marca como lidas as mensagens recebidas (não as próprias). */
  async markRead(
    userId: string,
    conversationId: string,
  ): Promise<{ read: number }> {
    const { customerId, sellerUserId } = await this.participants(
      userId,
      conversationId,
    );
    const result = await this.db
      .getRepository(Message)
      .update(
        { conversationId, senderId: Not(userId), readAt: IsNull() },
        { readAt: new Date() },
      );
    const other = userId === customerId ? sellerUserId : customerId;
    this.events.emit([other], 'read', { conversationId, readerId: userId });
    return { read: result.affected ?? 0 };
  }

  private async participants(
    userId: string,
    conversationId: string,
  ): Promise<Participants> {
    const conversation = await this.db
      .getRepository(Conversation)
      .findOneBy({ id: conversationId });
    if (!conversation) throw new NotFoundException('Conversa não encontrada');
    const [owner] = await this.db.query<{ user_id: string }[]>(
      `SELECT se.user_id FROM tb_business b JOIN tb_sellers se ON se.id = b.seller_id
        WHERE b.id = $1`,
      [conversation.businessId],
    );
    const sellerUserId = owner?.user_id;
    if (userId !== conversation.userId && userId !== sellerUserId) {
      throw new ForbiddenException('Conversa de outro usuário');
    }
    return { conversation, customerId: conversation.userId, sellerUserId };
  }

  private async summaries(
    userId: string,
    ids?: string[],
  ): Promise<ConversationSummary[]> {
    const rows = await this.db.query<
      {
        id: string;
        customer_id: string;
        customer_name: string;
        business_id: string;
        business_name: string;
        seller_user_id: string;
        body: string | null;
        sender_id: string | null;
        created_at: Date | null;
        unread: string;
      }[]
    >(
      `SELECT c.id, c.user_id AS customer_id, u.name AS customer_name,
              b.id AS business_id, b.name AS business_name, se.user_id AS seller_user_id,
              m.body, m.sender_id, m.created_at,
              (SELECT COUNT(*) FROM tb_messages x
                WHERE x.conversation_id = c.id AND x.sender_id <> $1 AND x.read_at IS NULL) AS unread
         FROM tb_conversations c
         JOIN tb_users u ON u.id = c.user_id
         JOIN tb_business b ON b.id = c.business_id
         JOIN tb_sellers se ON se.id = b.seller_id
         LEFT JOIN LATERAL (
           SELECT body, sender_id, created_at FROM tb_messages
            WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1
         ) m ON TRUE
        WHERE (c.user_id = $1 OR se.user_id = $1)
          AND ($2::uuid[] IS NULL OR c.id = ANY($2::uuid[]))
        ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
        LIMIT 100`,
      [userId, ids ?? null],
    );
    return rows.map((r) => ({
      id: r.id,
      role: r.customer_id === userId ? 'customer' : 'business',
      business: { id: r.business_id, name: r.business_name },
      // O vendedor vê só o primeiro nome do cliente.
      customer: { id: r.customer_id, name: r.customer_name.split(' ')[0] },
      lastMessage: r.body
        ? { body: r.body, senderId: r.sender_id!, createdAt: r.created_at! }
        : null,
      unread: Number(r.unread),
    }));
  }
}
