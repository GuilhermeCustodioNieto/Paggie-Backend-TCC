import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../config/security/current-user.decorator';
import { ChatService } from './chat.service';
import {
  MessagesQueryDto,
  SendMessageDto,
  StartConversationDto,
} from './dto/chat.dto';

@ApiTags('Chat')
@ApiBearerAuth()
@Controller('chat/conversations')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @ApiOperation({ summary: 'Abre (ou devolve) a conversa com uma loja' })
  start(@CurrentUser('sub') userId: string, @Body() dto: StartConversationDto) {
    return this.chat.start(userId, dto.businessId);
  }

  @Get()
  @ApiOperation({ summary: 'Minhas conversas (cliente e loja), com não lidas' })
  list(@CurrentUser('sub') userId: string) {
    return this.chat.list(userId);
  }

  @Get(':id/messages')
  @ApiOperation({
    summary: 'Mensagens (cursor `before`, mais antigas primeiro)',
  })
  messages(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: MessagesQueryDto,
  ) {
    return this.chat.messages(userId, id, query);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Envia mensagem (push via socket /chat)' })
  send(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chat.send(userId, id, dto.body);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marca as mensagens recebidas como lidas' })
  read(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.chat.markRead(userId, id);
  }
}
