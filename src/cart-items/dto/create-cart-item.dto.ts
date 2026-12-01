import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsPositive,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class CreateCartItemDto {
  @ApiProperty({ description: 'ID do usuário dono do carrinho' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({ description: 'ID do produto a ser adicionado' })
  @IsUUID()
  productId: string;

  @ApiProperty({
    description: 'Quantidade a adicionar no carrinho',
    example: 1,
  })
  @IsInt()
  @IsPositive()
  quantity: number;
}
