import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private service: PaymentsService) {}
  @Get('generate/:id')
  generateQr(@Param('id') id: string) {
    const callbackUrl = `https://tcc-pagamentos.beeceptor.com/qrcode/${id}`;

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(callbackUrl)}`;

    return {
      id,
      qrCodeUrl: qrUrl,
      scanUrl: callbackUrl,
    };
  }

  @Post('callback')
  handleCallback(@Body() data: any) {
    console.log('Pagamento simulado recebido:', data);
    return { success: true };
  }

  @Post('checkout')
  async createCheckout(@Body() body) {
    return this.service.createCheckout(body.items, body.email);
  }
}
