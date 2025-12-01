import { PartialType } from '@nestjs/swagger';
import { CreatePaggieReviewDto } from './create-paggie-review.dto';

export class UpdatePaggieReviewDto extends PartialType(CreatePaggieReviewDto) {}
