import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

/** Só a quantidade muda; carrinho e produto são fixos. */
export class UpdateCartItemDto {
  @ApiPropertyOptional({ description: 'Nova quantidade do item' })
  @IsOptional()
  @IsInt()
  @Min(0)
  quantity?: number;
}
