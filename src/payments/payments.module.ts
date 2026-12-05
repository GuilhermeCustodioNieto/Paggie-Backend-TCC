import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersModule } from '../orders/orders.module';
import { Payment } from './entities/payment.entity';
import { MercadoPagoGateway } from './gateway/mercado-pago.gateway';
import { PAYMENT_GATEWAY } from './gateway/payment-gateway';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment]), OrdersModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    { provide: PAYMENT_GATEWAY, useClass: MercadoPagoGateway },
  ],
})
export class PaymentsModule {}
