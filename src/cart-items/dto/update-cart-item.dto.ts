import { PartialType } from '@nestjs/swagger';
import { CreateCartItemDto } from './create-cart-item.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdateCartItemDto extends PartialType(CreateCartItemDto) {
	@ApiPropertyOptional({ description: 'Nova quantidade do item' })
	@IsOptional()
	@IsInt()
	@Min(0)
	quantity?: number;
}
