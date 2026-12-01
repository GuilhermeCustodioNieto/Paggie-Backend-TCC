// update-user.dto.ts
import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  MaxLength,
  ValidateNested,
  IsDate,
  MaxDate,
  MinDate,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { UpdateAddressDto } from './update-address.dto';

/** Senha não é alterada aqui (ver `PATCH /users/:id/reset-password`). */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password'] as const),
) {
  @ApiPropertyOptional({
    example: 'Guilherme Custódio',
    description: 'Nome completo do usuário',
  })
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    example: 'guilherme@email.com',
    description: 'Email do usuário',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    example: '+55 11 99999-9999',
    description:
      'Telefone do usuário no formato internacional +55 XX XXXXX-XXXX',
  })
  @IsOptional()
  @Matches(/^\+55 \d{2} \d{5}-\d{4}$/, {
    message: 'O número de telefone deve estar no formato +55 11 99999-9999',
  })
  phone?: string;

  @ApiPropertyOptional({
    example: '1990-01-01',
    description: 'Endereço do usuário',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateAddressDto)
  addresses?: UpdateAddressDto[];

  @ApiPropertyOptional({
    example: '2007-09-11',
    description: 'Data de nascimento do usuário',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'A data de nascimento deve ser uma data válida' })
  @MinDate(new Date('1900-01-01'), {
    message: 'A data de nascimento é inválida',
  })
  @MaxDate(new Date(), {
    message: 'A data de nascimento é inválida',
  })
  birthDate?: Date;
}
