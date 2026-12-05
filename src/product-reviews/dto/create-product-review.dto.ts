import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';

export class CreateProductReviewDto {
  @ApiProperty({ example: 'Chegou rápido e bem embalado.' })
  @IsString()
  @Length(3, 1000)
  description: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rate: number;

  @ApiProperty({
    description: 'Item do pedido entregue que está sendo avaliado',
  })
  @IsUUID()
  idOrderItem: string;
}
