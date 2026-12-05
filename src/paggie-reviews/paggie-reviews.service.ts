import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePaggieReviewDto } from './dto/create-paggie-review.dto';
import { UpdatePaggieReviewDto } from './dto/update-paggie-review.dto';
import { PaggieReview } from './entities/paggie-review.entity';
import { CacheService } from '../cache/cache.service';
import { CacheGroups } from '../cache/cache-keys';

const TTL = 3600;

@Injectable()
export class PaggieReviewsService {
  constructor(
    @InjectRepository(PaggieReview)
    private readonly paggieReviewRepository: Repository<PaggieReview>,
    private readonly cache: CacheService,
  ) {}

  /** Antes só montava a entidade e nunca gravava. */
  async create(dto: CreatePaggieReviewDto) {
    const saved = await this.paggieReviewRepository.save(
      this.paggieReviewRepository.create(dto),
    );
    await this.cache.invalidate(CacheGroups.paggieReviews());
    return saved;
  }

  findAll(): Promise<PaggieReview[]> {
    return this.cache.getOrSet(CacheGroups.paggieReviews(), ['all'], TTL, () =>
      this.paggieReviewRepository.find(),
    );
  }

  async findOne(id: string) {
    const review = await this.paggieReviewRepository.findOneBy({ id });
    if (!review) throw new NotFoundException('Depoimento não encontrado');
    return review;
  }

  async update(id: string, dto: UpdatePaggieReviewDto) {
    const review = await this.findOne(id);
    const saved = await this.paggieReviewRepository.save(
      this.paggieReviewRepository.merge(review, dto),
    );
    await this.cache.invalidate(CacheGroups.paggieReviews());
    return saved;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.paggieReviewRepository.delete(id);
    await this.cache.invalidate(CacheGroups.paggieReviews());
  }
}
