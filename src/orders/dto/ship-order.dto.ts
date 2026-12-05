import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class ShipOrderDto {
  @ApiProperty({ example: 'AA123456789BR' })
  @IsString()
  @Length(3, 60)
  @Matches(/^[\w\s.\-/#]+$/, { message: 'Código de rastreio inválido' })
  trackingCode: string;

  @ApiPropertyOptional({ example: 'Correios' })
  @IsOptional()
  @IsString()
  @Length(2, 60)
  carrier?: string;
}
