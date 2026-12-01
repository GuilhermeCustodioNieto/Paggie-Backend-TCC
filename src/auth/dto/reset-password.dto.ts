import { ApiProperty } from '@nestjs/swagger';
import { IsJWT, IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token recebido no link do e-mail' })
  @IsJWT()
  token: string;

  @ApiProperty({ description: 'Nova senha', minLength: 6 })
  @IsString()
  @MinLength(6)
  @MaxLength(255)
  newPassword: string;
}
