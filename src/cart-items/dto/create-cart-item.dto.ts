import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive, IsString } from 'class-validator';

export class CreateCartItemDto {
  @ApiProperty({ description: 'ID do usuário dono do carrinho' })
  @IsString()
  userId: string;

  @ApiProperty({ description: 'ID do produto a ser adicionado' })
  @IsString()
  productId: string;

  @ApiProperty({
    description: 'Quantidade a adicionar no carrinho',
    example: 1,
  })
  @IsInt()
  @IsPositive()
  quantity: number;
}
