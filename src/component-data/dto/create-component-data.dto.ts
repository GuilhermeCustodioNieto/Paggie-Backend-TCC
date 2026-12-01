import {
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsArray,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateComponentDataDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: '9f36fbef-4f7c-4b54-9d5c-a02a4f6031ec',
    description: 'UUID do componente',
  })
  id: string;

  @ApiProperty({
    example: 'product-carousel',
    description:
      'Tipo do componente (ex: button, image, text, product-carousel)',
  })
  @IsString()
  @IsNotEmpty()
  type: string;

  @ApiProperty({
    example: { title: 'Promoções', showPrice: true },
    description: 'Propriedades específicas do componente',
  })
  @IsObject()
  @IsNotEmpty()
  props: Record<string, any>;

  @ApiProperty({
    example: 'c2324e67-1a8a-4f93-b79f-47f11ef4b198',
    description: 'ID do componente associado',
  })
  @IsUUID()
  @IsNotEmpty()
  componentId: string;

  @ApiProperty({
    example: [
      '7d92356a-4b6a-4a6a-9f2e-63a2b18d72f1',
      'a9a1e64c-bb4b-4e97-bb8f-b2f96205f07a',
    ],
    description: 'Lista de IDs de produtos associados (opcional)',
    required: false,
  })
  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  productIds?: string[];
}
