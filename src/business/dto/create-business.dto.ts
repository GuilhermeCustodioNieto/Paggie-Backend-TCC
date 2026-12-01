import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  IsArray,
  ArrayNotEmpty,
  IsEnum,
  IsOptional,
  IsNumber,
  Min,
  Max,
} from 'class-validator';
import { DeliveryMethod } from '../entities/delivery-method';
import { Gender } from '../entities/gender';

export class CreateBusinessDto {
  @ApiProperty({
    description: 'Nome do negócio',
    example: 'Padaria do João',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Documento do negócio (CNPJ, CPF etc.)',
    example: '12345678000199',
    required: false,
  })
  @IsString()
  @IsOptional()
  document?: string;

  @ApiProperty({
    description: 'Descrição do negócio',
    example: 'Minha padaria é muito legal, feliz e maravilhosa, recomendo!',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description:
      'ID do vendedor dono do negócio. Só ADMIN informa; para vendedor vem do token.',
    example: 'a1b2c3d4-e5f6-7890-ab12-cd34ef567890',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  sellerId?: string;

  @ApiProperty({
    description: 'ID do endereço associado (opcional)',
    example: 'a1b2c3d4-e5f6-7890-ab12-cd34ef567890',
    required: false,
  })
  @IsUUID()
  @IsOptional()
  addressId?: string;

  @ApiProperty({
    description: 'IDs das categorias associadas ao negócio',
    type: [String],
    example: [
      'e1234567-89ab-4cde-f012-3456789abcde',
      'c9876543-21fe-4dc0-ba98-7654321fedcb',
    ],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('all', { each: true })
  categoriesId: string[];

  @ApiProperty({
    description: 'Métodos de entrega oferecidos',
    enum: DeliveryMethod,
    isArray: true,
    example: [
      DeliveryMethod.OWN_DELIVERY,
      DeliveryMethod.PICKUP_IN_STORE,
      DeliveryMethod.POST,
    ],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(DeliveryMethod, { each: true })
  deliveryMethods: DeliveryMethod[];

  @ApiProperty({
    description: 'Idade mínima do público-alvo',
    example: 18,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  minimumTargetAge: number;

  @ApiProperty({
    description: 'Idade máxima do público-alvo',
    example: 60,
    maximum: 120,
  })
  @IsNumber()
  @Max(120)
  maximumTargetAge: number;

  @ApiProperty({
    description: 'Gênero do público-alvo',
    enum: Gender,
    isArray: true,
    example: [Gender.MALE, Gender.FEMALE],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Gender, { each: true })
  targetGender: Gender[];
}
