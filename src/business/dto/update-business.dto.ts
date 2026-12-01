import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsEnum,
  IsArray,
  IsOptional,
  IsUUID,
  IsString,
  Min,
  Max,
} from 'class-validator';
import { CreateBusinessDto } from './create-business.dto';
import { Gender } from '../entities/gender';
import { Status } from 'src/user/entities/status';
import { DeliveryMethod } from '../entities/delivery-method';
import { OmitType, PartialType } from '@nestjs/swagger';

/** O dono (`sellerId`) não muda por aqui. */
export class UpdateBusinessDto extends PartialType(
  OmitType(CreateBusinessDto, ['sellerId'] as const),
) {
  @ApiPropertyOptional({
    description: 'Idade mínima do público-alvo',
    example: 20,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minimumTargetAge?: number;

  @ApiPropertyOptional({
    description: 'Idade máxima do público-alvo',
    example: 50,
  })
  @IsOptional()
  @IsNumber()
  @Max(120)
  maximumTargetAge?: number;

  @ApiPropertyOptional({
    description: 'Gêneros do público-alvo',
    enum: Gender,
    isArray: true,
    example: [Gender.MALE],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(Gender, { each: true })
  targetGender?: Gender[];

  @ApiPropertyOptional({
    description: 'Status atual do negócio',
    enum: Status,
    example: Status.ACTIVE,
  })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;

  @ApiPropertyOptional({
    description: 'ID do endereço associado',
    example: 'b1234567-89ab-4cde-f012-3456789abcde',
  })
  @IsOptional()
  @IsUUID()
  addressId?: string;

  @ApiPropertyOptional({
    description: 'ID da categoria principal (opcional)',
    example: 'c9876543-21fe-4dc0-ba98-7654321fedcb',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({
    description: 'Nome do negócio',
    example: 'Padaria do João - Unidade 2',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Documento do negócio',
    example: '98765432000188',
  })
  @IsOptional()
  @IsString()
  document?: string;

  @ApiPropertyOptional({
    description: 'Métodos de entrega oferecidos',
    enum: DeliveryMethod,
    isArray: true,
    example: [
      DeliveryMethod.OWN_DELIVERY,
      DeliveryMethod.PICKUP_IN_STORE,
      DeliveryMethod.POST,
    ],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(DeliveryMethod, { each: true })
  deliveryMethods?: DeliveryMethod[];
}
