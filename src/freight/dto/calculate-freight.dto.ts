import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// DTO para requisição de cálculo de frete
export class CalculateFreightDto {
  // CEP apenas números com 8 dígitos (ex: 01001000)
  @IsString()
  @Matches(/^\d{8}$/i, {
    message: 'CEP deve conter exatamente 8 dígitos numéricos',
  })
  @ApiProperty({
    description: 'CEP de destino (apenas números, 8 dígitos)',
    example: '01001000',
    minLength: 8,
    maxLength: 8,
  })
  cep: string;

  // Lista de IDs de produtos (UUIDs)
  @IsArray()
  @ArrayNotEmpty({ message: 'Informe ao menos um produto' })
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  @ApiProperty({
    description: 'Lista de IDs (UUID) dos produtos para cálculo',
    example: [
      'f2ecf1f3-4c87-4d93-a91f-86b3c4d9f8c1',
      'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
    ],
    isArray: true,
    type: String,
  })
  productIds: string[];

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @ApiPropertyOptional({
    description:
      'Quantidades correspondentes aos productIds (mesma ordem). Opcional.',
    example: [1, 2],
    isArray: true,
    type: Number,
  })
  quantities?: number[];
}

// Resposta do cálculo de frete
export interface FreightItemDimension {
  id: string;
  quantity: number;
  height: number | null;
  width: number | null;
  weight: number | null;
}

export interface CalculateFreightResponse {
  cep: string;
  totalWeightKg: number;
  items: FreightItemDimension[];
  price: number; // em BRL
  currency: 'BRL';
  estimatedDeliveryDays: number;
}
