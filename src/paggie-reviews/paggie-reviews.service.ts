import { Injectable, NotFoundException } from '@nestjs/common';
import { CreatePaggieReviewDto } from './dto/create-paggie-review.dto';
import { UpdatePaggieReviewDto } from './dto/update-paggie-review.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { PaggieReview } from './entities/paggie-review.entity';
import { Repository } from 'typeorm';

@Injectable()
export class PaggieReviewsService {
  constructor(
    @InjectRepository(PaggieReview)
    private readonly paggieReviewRepository: Repository<PaggieReview>,
  ) {}

  create(createPaggieReviewDto: CreatePaggieReviewDto) {
    return this.paggieReviewRepository.create(createPaggieReviewDto);
  }

  findAll() {
    return this.paggieReviewRepository.find();
  }

  async findOne(id: string) {
    const paggieReview = await this.paggieReviewRepository.findOneBy({ id });
    return paggieReview;
  }

  async update(id: string, updatePaggieReviewDto: UpdatePaggieReviewDto) {
    const paggieReview = await this.findOne(id);
    if (!paggieReview) throw new NotFoundException(paggieReview);

    this.paggieReviewRepository.merge(paggieReview, updatePaggieReviewDto);
    return this.paggieReviewRepository.save(paggieReview);
  }

  async remove(id: string) {
    const paggieReview = await this.findOne(id);
    if (!paggieReview) throw new NotFoundException(paggieReview);

    return this.paggieReviewRepository.delete(id);
  }
}
