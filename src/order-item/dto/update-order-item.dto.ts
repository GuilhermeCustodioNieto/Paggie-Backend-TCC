import { PartialType } from '@nestjs/mapped-types';
import { CreateOrderItemDto } from './create-order-item.dto';

// Nota: mesmo que esse DTO permita alguns campos serem atualizados,
// o campo de preço unitário não existe no DTO de criação e, portanto,
// não deve ser atualizável pelo cliente. As validações e proteção
// contra atualização de preço são aplicadas no service.
export class UpdateOrderItemDto extends PartialType(CreateOrderItemDto) {}
