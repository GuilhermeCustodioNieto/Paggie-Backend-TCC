import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class UpdatePasswordDto {
  @ApiProperty({
    example: 'novaSenha123',
    description: 'Nova senha do usuário',
  })
  @IsString()
  @MinLength(6)
  newPassword: string;

  @ApiProperty({
    example: 'novaSenha123',
    description:
      'Confirmação da nova senha (deve ser igual à nova senha). Campo opcional.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  confirmNewPassword?: string;

  @ApiProperty({
    example: 'senhaAtual456',
    description: 'Senha atual do usuário. Campo opcional.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;
}
