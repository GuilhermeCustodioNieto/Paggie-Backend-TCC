import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { OrderStatus, PaymentMethod } from '../entities/order.entity';

export class CreateOrderDto {
  @ApiProperty({ description: 'ID do usuário dono do pedido', format: 'uuid' })
  @IsString()
  userId: string;

  @ApiProperty({
    description: 'ID do endereço de entrega do pedido',
    format: 'uuid',
  })
  @IsString()
  addressId: string;

  @ApiProperty({ enum: PaymentMethod, description: 'Forma de pagamento' })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @ApiProperty({
    enum: OrderStatus,
    required: false,
    description: 'Status inicial do pedido',
  })
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
