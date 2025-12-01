import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class UpdateSellerPlanDto {
  @ApiProperty({
    description: 'ID do vendedor (seller) que terá o plano atualizado',
  })
  @IsString()
  sellerId: string;

  @ApiProperty({
    description: 'ID do plano a ser atribuído ao vendedor',
  })
  @IsString()
  planId: string;
}
