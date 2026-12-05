import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import {
  CalculateFreightDto,
  CalculateFreightResponse,
} from './dto/calculate-freight.dto';
import { FreightLine, quoteFreight } from './freight-calculator';

@Injectable()
export class FreightService {
  constructor(
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
  ) {}

  /** Cotação para a tela do carrinho (sem imagens: só as medidas). */
  async calculate(dto: CalculateFreightDto): Promise<CalculateFreightResponse> {
    const { cep, productIds, quantities } = dto;
    const found = await this.products.find({
      where: { id: In(productIds) },
      select: { id: true, height: true, width: true, weight: true },
    });
    const byId = new Map(found.map((p) => [p.id, p]));

    const lines: FreightLine[] = productIds.map((id, index) => {
      const product = byId.get(id);
      if (!product) throw new NotFoundException(`Produto ${id} não encontrado`);
      return { product, quantity: quantities?.[index] ?? 1 };
    });

    const quote = quoteFreight(cep, lines);
    return {
      cep,
      ...quote,
      currency: 'BRL',
      items: lines.map(({ product, quantity }) => ({
        id: product.id,
        quantity,
        height: product.height ?? null,
        width: product.width ?? null,
        weight: product.weight ?? null,
      })),
    };
  }
}
