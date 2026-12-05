import { Injectable } from '@nestjs/common';

export type IndicatorStatus = 'up' | 'down' | 'disabled';
export type Indicator = () => Promise<IndicatorStatus>;

/**
 * Registro de dependências opcionais (Redis etc.). Cada módulo registra a
 * sua; a falha de uma delas deixa a API "degraded", não fora do ar.
 */
@Injectable()
export class HealthIndicators {
  private readonly indicators = new Map<string, Indicator>();

  register(name: string, indicator: Indicator): void {
    this.indicators.set(name, indicator);
  }

  async check(): Promise<Record<string, IndicatorStatus>> {
    const entries = await Promise.all(
      [...this.indicators].map(async ([name, indicator]) => {
        try {
          return [name, await indicator()] as const;
        } catch {
          return [name, 'down' as const] as const;
        }
      }),
    );
    return Object.fromEntries(entries);
  }
}
