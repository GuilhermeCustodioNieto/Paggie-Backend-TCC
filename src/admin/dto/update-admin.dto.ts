import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateAdminDto } from './create-admin.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsEmail, MaxLength } from 'class-validator';

/** Senha não é alterada aqui (ver `PATCH /admin/:id/reset-password`). */
export class UpdateAdminDto extends PartialType(
  OmitType(CreateAdminDto, ['password'] as const),
) {
  @ApiPropertyOptional({
    description: 'Nome completo do administrador',
    example: 'Guilherme Custódio',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'E-mail do administrador',
    example: 'guilherme@email.com',
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;
}
