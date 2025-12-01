import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength } from 'class-validator';

export class LoginAdminDto {
  @ApiProperty({
    description: 'Email do administrador',
    example: 'admin@email.com',
    maxLength: 255,
  })
  @IsEmail()
  @IsString()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    description: 'Senha do administrador',
    example: 'senhaSegura123',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  password: string;
}
