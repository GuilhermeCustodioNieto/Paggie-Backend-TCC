import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { CurrentUser } from '../config/security/current-user.decorator';
import type { AuthUser } from '../config/security/auth-user';
import { Public } from '../config/security/public.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';
import { verifyWebhookSignature } from './webhook-signature';

interface WebhookBody {
  type?: string;
  action?: string;
  data?: { id?: string | number };
}

@ApiTags('Pagamentos')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('config')
  @ApiOperation({
    summary: 'Formas de pagamento disponíveis',
    description:
      '`mercadoPago: false` → o front fecha o pedido como TO_ARRANGE (WhatsApp).',
  })
  paymentConfig() {
    return this.payments.publicConfig();
  }

  @Post('checkout')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Abre o Checkout Pro para pedidos pendentes do usuário',
    description: 'Devolve `initPoint`: redirecione o comprador para ele.',
  })
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CreatePaymentDto) {
    return this.payments.checkout(user.sub, dto.orderIds);
  }

  @Get('checkout/:checkoutId')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Situação do pagamento (página de retorno)' })
  status(
    @CurrentUser() user: AuthUser,
    @Param('checkoutId', ParseUUIDPipe) checkoutId: string,
  ) {
    return this.payments.status(user.sub, checkoutId);
  }

  @Public()
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(200)
  @ApiOperation({ summary: 'Notificações do Mercado Pago (assinadas)' })
  async webhook(
    @Body() body: WebhookBody,
    @Query('data.id') queryDataId: string | undefined,
    @Query('type') queryType: string | undefined,
    @Headers('x-signature') signature: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
  ): Promise<{ received: true }> {
    const dataId = queryDataId ?? body?.data?.id?.toString();
    const secret = this.config.get<string>('MP_WEBHOOK_SECRET');
    if (
      !secret ||
      !verifyWebhookSignature({ secret, signature, requestId, dataId })
    ) {
      throw new UnauthorizedException('Assinatura inválida');
    }
    if ((queryType ?? body?.type) === 'payment' && dataId) {
      await this.payments.handleNotification(dataId);
    }
    return { received: true };
  }
}
