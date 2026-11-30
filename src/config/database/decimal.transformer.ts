import { ColumnOptions, ValueTransformer } from 'typeorm';

/**
 * O driver `pg` devolve `decimal/numeric` como string (para não perder
 * precisão). Os valores do Paggie são monetários com 2 casas, que cabem
 * com folga em `number` — convertemos na leitura.
 */
export class DecimalTransformer implements ValueTransformer {
  to(value: number | null | undefined): number | null | undefined {
    return value;
  }

  from(value: string | null | undefined): number | null | undefined {
    return value === null || value === undefined ? value : Number(value);
  }
}

/** `decimal(10,2)` que sai como número. Use em `@Column(decimalColumn())`. */
export function decimalColumn(options: ColumnOptions = {}): ColumnOptions {
  return {
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: new DecimalTransformer(),
    ...options,
  };
}
