import { Test, TestingModule } from '@nestjs/testing';
import { PaggieReviewsService } from './paggie-reviews.service';

describe('PaggieReviewsService', () => {
  let service: PaggieReviewsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaggieReviewsService],
    }).compile();

    service = module.get<PaggieReviewsService>(PaggieReviewsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
