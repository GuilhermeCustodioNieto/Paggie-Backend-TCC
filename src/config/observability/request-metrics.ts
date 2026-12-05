/**
 * Latência das últimas N requisições (janela circular) e contagem por classe
 * de status, para `/api/health/metrics` [E1.6]. Por processo, em memória.
 */
export class RequestMetrics {
  private readonly window: number[];
  private next = 0;
  private filled = 0;
  private readonly statuses: Record<string, number> = {};

  constructor(private readonly size = 2000) {
    this.window = new Array<number>(size).fill(0);
  }

  record(ms: number, status: number): void {
    this.window[this.next] = ms;
    this.next = (this.next + 1) % this.size;
    this.filled = Math.min(this.filled + 1, this.size);
    const bucket = `${Math.floor(status / 100)}xx`;
    this.statuses[bucket] = (this.statuses[bucket] ?? 0) + 1;
  }

  snapshot() {
    const sorted = this.window.slice(0, this.filled).sort((a, b) => a - b);
    const at = (q: number) =>
      sorted.length
        ? Number(
            sorted[
              Math.min(sorted.length - 1, Math.floor(q * sorted.length))
            ].toFixed(1),
          )
        : 0;
    return {
      sample: sorted.length,
      p50: at(0.5),
      p95: at(0.95),
      p99: at(0.99),
      statuses: { ...this.statuses },
    };
  }
}

/** Instância do processo (o middleware é criado pelo Nest; sem DI aqui). */
export const requestMetrics = new RequestMetrics();
