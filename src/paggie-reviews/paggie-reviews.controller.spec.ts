import { Test, TestingModule } from '@nestjs/testing';
import { PaggieReviewsController } from './paggie-reviews.controller';
import { PaggieReviewsService } from './paggie-reviews.service';

describe('PaggieReviewsController', () => {
  let controller: PaggieReviewsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaggieReviewsController],
      providers: [PaggieReviewsService],
    }).compile();

    controller = module.get<PaggieReviewsController>(PaggieReviewsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
