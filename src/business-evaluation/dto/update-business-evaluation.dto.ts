import { PartialType, PickType } from '@nestjs/swagger';
import { CreateBusinessEvaluationDto } from './create-business-evaluation.dto';

export class UpdateBusinessEvaluationDto extends PartialType(
  PickType(CreateBusinessEvaluationDto, ['description', 'note'] as const),
) {}
