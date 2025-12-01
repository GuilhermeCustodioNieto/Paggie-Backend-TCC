import { PartialType } from '@nestjs/swagger';
import { CreateOrderDto } from './create-order.dto';
import { OrderStatus, PaymentMethod } from '../entities/order.entity';

export class UpdateOrderDto extends PartialType(CreateOrderDto) {
	// Apenas para registrar os enums no Swagger corretamente quando partial
	status?: OrderStatus;
	paymentMethod?: PaymentMethod;
}
