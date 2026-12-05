import { PartialType } from '@nestjs/swagger';
import { CreateBusinessEvaluationDto } from './create-business-evaluation.dto';

export class UpdateBusinessEvaluationDto extends PartialType(
  CreateBusinessEvaluationDto,
) {}
