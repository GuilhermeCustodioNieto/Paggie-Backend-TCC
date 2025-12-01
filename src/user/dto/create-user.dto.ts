import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsDateString,
  IsOptional,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsPhoneNumber,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    description: 'Nome completo do usuário',
    example: 'Guilherme Custódio',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'E-mail do usuário',
    example: 'example@gmail.com',
    maxLength: 255,
  })
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @ApiPropertyOptional({
    description: 'Telefone do usuário',
    example: '+5511999999999',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  @IsPhoneNumber('BR')
  phone?: string;

  @ApiProperty({
    description: 'Senha do usuário',
    example: 'senhaDeExemplo',
    minLength: 6,
    maxLength: 255,
  })
  @IsString()
  @MinLength(6)
  @MaxLength(255)
  password: string;

  @ApiPropertyOptional({
    description: 'Data de nascimento do usuário',
    example: '2000-01-01',
    type: 'string',
    format: 'date',
  })
  @IsDateString()
  @IsOptional()
  birthDate?: Date;
}
