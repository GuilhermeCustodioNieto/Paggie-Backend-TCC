// src/pages/dto/find-by-type.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TypePage } from '../entities/TypePage';

export class FindByTypeDto {
  @ApiProperty({
    enum: TypePage,
    description: 'Tipo da página',
    example: TypePage.CUSTOMER_VIEW,
  })
  @IsEnum(TypePage, { message: 'Tipo de página inválido' })
  type: TypePage;
}
