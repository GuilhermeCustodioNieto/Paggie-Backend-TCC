import {
  IsAlphanumeric,
  IsEmail,
  IsNotEmpty,
  IsOptional,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpgradeSellerDto {
  @ApiProperty({
    description: 'Email do usuário que será atualizado para vendedor',
    example: 'example@gmail.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Senha do usuário para validação',
    example: 'senhaDeExemplo',
  })
  @IsAlphanumeric()
  @IsOptional()
  password: string;

  @ApiProperty({
    description: 'Documento do vendedor',
    example: '000.000.000-00',
  })
  @IsNotEmpty()
  document: string;
}
