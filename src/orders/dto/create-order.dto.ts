import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaymentMethod } from '../entities/order.entity';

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

  @ApiProperty({ enum: PaymentMethod, description: 'Forma de pagamento' })
  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;
}
