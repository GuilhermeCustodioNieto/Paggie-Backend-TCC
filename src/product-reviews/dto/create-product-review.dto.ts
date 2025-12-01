import { IsNotEmpty, IsNumber, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateProductReviewDto {
  @ApiProperty({
    description: 'Descrição da avaliação sobre o produto',
    example: 'O produto chegou rápido e atendeu minhas expectativas.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Nota da avaliação, geralmente de 1 a 5',
    example: 5,
  })
  @IsNumber()
  @IsNotEmpty()
  rate: number;

  @ApiProperty({
    description: 'ID do item do pedido relacionado à avaliação',
    example: 'd9b1c74e-7b1c-4c65-9c46-9fa5d1f4c1b8',
  })
  @IsUUID()
  @IsNotEmpty()
  idOrderItem: string;
}
