import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductsService } from '../products/products.service';
import {
  CalculateFreightDto,
  CalculateFreightResponse,
  FreightItemDimension,
} from './dto/calculate-freight.dto';

@Injectable()
export class FreightService {
  constructor(private readonly productsService: ProductsService) {}

  // Regras simples de precificação (poderá ser extraído para config/env)
  private readonly baseFee = 12; // taxa fixa em BRL
  private readonly pricePerKg = 5; // por kg
  private readonly dimensionFactor = 0.02; // (altura x largura) em cm^2 -> BRL

  async calculate(dto: CalculateFreightDto): Promise<CalculateFreightResponse> {
    const { cep, productIds } = dto;

    // Busca produtos e coleta dimensões/peso
    const products = await Promise.all(
      productIds.map(async (id) => {
        const p = await this.productsService.findOne(id);
        if (!p) throw new NotFoundException(`Produto ${id} não encontrado`);
        return p;
      }),
    );

    const items: FreightItemDimension[] = products.map((p) => ({
      id: p.id,
      altura: (p as any).altura ?? null,
      largura: (p as any).largura ?? null,
      peso: (p as any).peso ?? null,
    }));

    const totalWeightKg = products.reduce(
      (acc, p: any) => acc + (Number(p.peso) || 0),
      0,
    );
    const areaSum = products.reduce(
      (acc, p: any) => acc + (Number(p.altura) || 0) * (Number(p.largura) || 0),
      0,
    );

    // Cálculo simples: taxa base + peso + fator de dimensão
    const price = Number(
      (
        this.baseFee +
        totalWeightKg * this.pricePerKg +
        (areaSum * this.dimensionFactor) / 10000
      ).toFixed(2),
    );

    // Estimativa simples por CEP (mock): capitais (começando por 0-2) 3 dias, outros 5-8
    const estimatedDeliveryDays = /^[0-2]/.test(cep)
      ? 3
      : /^[3-6]/.test(cep)
        ? 5
        : 8;

    return {
      cep,
      totalWeightKg: Number(totalWeightKg.toFixed(3)),
      items,
      price,
      currency: 'BRL',
      estimatedDeliveryDays,
    };
  }
}
