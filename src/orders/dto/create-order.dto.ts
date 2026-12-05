import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaymentMethod } from '../entities/order.entity';

/** Formas aceitas ao fechar o carrinho (as demais vêm do Checkout Pro). */
export const CHECKOUT_PAYMENT_METHODS = [
  PaymentMethod.MERCADO_PAGO,
  PaymentMethod.TO_ARRANGE,
];

export class CreateOrderDto {
  @ApiProperty({ description: 'ID do usuário dono do pedido', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({
    description: 'ID do endereço de entrega do pedido',
    format: 'uuid',
  })
  @IsUUID()
  addressId: string;

  @ApiProperty({
    enum: CHECKOUT_PAYMENT_METHODS,
    description:
      'MERCADO_PAGO: paga no Checkout Pro (POST /payments/checkout). TO_ARRANGE: combina com o vendedor pelo WhatsApp.',
  })
  @IsIn(CHECKOUT_PAYMENT_METHODS, {
    message: 'Forma de pagamento deve ser MERCADO_PAGO ou TO_ARRANGE',
  })
  paymentMethod: PaymentMethod;
}
