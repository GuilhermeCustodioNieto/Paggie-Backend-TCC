import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination';
import { Status } from '../../user/entities/status';

export class AdminBusinessQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: Status,
    description: 'Ex.: UNDER_ANALYSIS (fila de aprovação)',
  })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;
}
