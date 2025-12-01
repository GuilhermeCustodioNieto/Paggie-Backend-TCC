import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsNumber } from 'class-validator';

export class UpdateCartDto {
  @ApiPropertyOptional({ description: 'Cupom do carrinho' })
  @IsOptional()
  @IsNumber()
  coupon?: number;

  @ApiPropertyOptional({ description: 'Frete do carrinho' })
  @IsOptional()
  @IsNumber()
  freight?: number;
}
