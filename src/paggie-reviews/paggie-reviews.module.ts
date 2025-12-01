import { Module } from '@nestjs/common';
import { PaggieReviewsService } from './paggie-reviews.service';
import { PaggieReviewsController } from './paggie-reviews.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaggieReview } from './entities/paggie-review.entity';

@Module({
  imports: [TypeOrmModule.forFeature([PaggieReview])],
  controllers: [PaggieReviewsController],
  providers: [PaggieReviewsService],
})
export class PaggieReviewsModule {}
