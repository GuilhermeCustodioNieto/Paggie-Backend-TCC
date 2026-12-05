/** Medidas de um produto como estão na entidade (`height`/`width`/`weight`). */
export interface FreightProduct {
  id: string;
  height?: number | null; // cm
  width?: number | null; // cm
  weight?: number | null; // kg
}

export interface FreightLine {
  product: FreightProduct;
  quantity: number;
}

export interface FreightQuote {
  price: number;
  totalWeightKg: number;
  estimatedDeliveryDays: number;
}

/** Regras do frete simulado (valores em BRL). */
export const FREIGHT_RULES = {
  baseFee: 12,
  pricePerKg: 5,
  /** BRL por cm² de face (altura × largura), por unidade. */
  pricePerCm2: 0.0002,
} as const;

const num = (value: number | null | undefined) => Number(value) || 0;
const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Frete de um envio (um negócio → um endereço). Antes lia `altura/peso/largura`,
 * que não existem na entidade, e sempre devolvia só a taxa base [B07].
 */
export function quoteFreight(cep: string, lines: FreightLine[]): FreightQuote {
  const totalWeightKg = lines.reduce(
    (acc, l) => acc + num(l.product.weight) * l.quantity,
    0,
  );
  const area = lines.reduce(
    (acc, l) => acc + num(l.product.height) * num(l.product.width) * l.quantity,
    0,
  );

  return {
    price: round2(
      FREIGHT_RULES.baseFee +
        totalWeightKg * FREIGHT_RULES.pricePerKg +
        area * FREIGHT_RULES.pricePerCm2,
    ),
    totalWeightKg: Math.round(totalWeightKg * 1000) / 1000,
    estimatedDeliveryDays: estimateDays(cep),
  };
}

/** Prazo simulado pela região do CEP (1º dígito). */
export function estimateDays(cep: string): number {
  if (/^[0-2]/.test(cep)) return 3;
  if (/^[3-6]/.test(cep)) return 5;
  return 8;
}
