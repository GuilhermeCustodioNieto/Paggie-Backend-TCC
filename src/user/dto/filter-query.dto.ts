import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** `?name=` dos filtros do admin (trecho do nome). */
export class NameFilterQueryDto {
  @ApiProperty({ example: 'maria' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}

/** `?email=` dos filtros do admin (trecho do e-mail, não precisa ser completo). */
export class EmailFilterQueryDto {
  @ApiProperty({ example: 'paggie' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;
}
