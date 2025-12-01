import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class CreateCartDto {
  @ApiProperty({ description: 'ID do usuário dono do carrinho' })
  @IsString()
  idUser: string;
}
