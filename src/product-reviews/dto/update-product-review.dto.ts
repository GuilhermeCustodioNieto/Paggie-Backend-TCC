import { PartialType, PickType } from '@nestjs/swagger';
import { CreateProductReviewDto } from './create-product-review.dto';

/** Só texto e nota mudam; o item avaliado não. */
export class UpdateProductReviewDto extends PartialType(
  PickType(CreateProductReviewDto, ['description', 'rate'] as const),
) {}
