import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ForgotPasswordAdminDto {
  @ApiProperty({
    description: 'E-mail do administrador para recuperação de senha',
    example: 'admin@example.com',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(255)
  email: string;
}
