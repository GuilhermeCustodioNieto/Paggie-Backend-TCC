import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsString, isString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'email do usuario',
    example: 'example@gmail.com',
    maxLength: 255,
  })
  @IsEmail()
  @IsString()
  email: string;

  @ApiProperty({
    description: 'senha do usuario',
    example: 'senhaDeExemplo',
    maxLength: 255,
  })
  @IsString()
  password: string;
}
