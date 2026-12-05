import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateBusinessEvaluationDto {
  /** Preenchido pelo servidor com o usuário do token. */
  @ApiHideProperty()
  @IsOptional()
  @IsUUID()
  valuerId?: string;

  @ApiProperty({ description: 'ID do negócio avaliado' })
  @IsUUID()
  businessId: string;

  @ApiProperty({ example: 'Atendimento rápido e simpático.' })
  @IsString()
  @Length(3, 1000)
  description: string;

  @ApiProperty({ example: 5, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  note: number;
}
