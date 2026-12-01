import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class EmailQueryDto {
  @ApiProperty({ example: 'exemplo@email.com' })
  @IsEmail()
  @MaxLength(255)
  email: string;
}
