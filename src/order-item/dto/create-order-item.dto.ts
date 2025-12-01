import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsPositive } from 'class-validator';

export class CreateOrderItemDto {
  @ApiProperty({
    example: 'uuid-do-produto',
    description: 'ID do produto associado',
  })
  @IsString()
  produtoId: string;

  @ApiProperty({
    example: 'uuid-do-pedido',
    description: 'ID do pedido associado',
  })
  @IsString()
  pedidoId: string;

  @ApiProperty({ example: 2, description: 'Quantidade do produto' })
  @IsNumber()
  @IsPositive()
  quantidade: number;

  // Observação: o preço unitário não deve ser enviado pelo cliente.
  // O backend sempre irá buscar o preço atual do produto no banco e
  // gravar o preço daquela compra no `order_item` para garantir
  // imutabilidade e segurança contra manipulação do cliente.
}
