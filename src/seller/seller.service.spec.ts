import { Test, TestingModule } from '@nestjs/testing';
import { SellerService } from './seller.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Seller } from './entities/seller.entity';
import { UserService } from '../user/user.service';

describe('SellerService', () => {
  let service: SellerService;

  const mockSellerRepository = {};

  const mockUserService = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SellerService,
        {
          provide: getRepositoryToken(Seller),
          useValue: mockSellerRepository,
        },
        {
          provide: UserService,
          useValue: mockUserService,
        },
      ],
    }).compile();

    service = module.get<SellerService>(SellerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
