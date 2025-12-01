import { IsEnum, IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TypeSite } from '../entities/TypeSite';

export class CreateSiteDto {
  @ApiProperty({
    example: 'uuid-do-negocio',
    description: 'ID do negócio associado ao site',
  })
  @IsUUID()
  @IsNotEmpty()
  businessId: string;

  @ApiProperty({
    enum: TypeSite,
    example: TypeSite.SKETCH,
    description: 'Tipo de site',
  })
  @IsEnum(TypeSite)
  type: TypeSite;
}
