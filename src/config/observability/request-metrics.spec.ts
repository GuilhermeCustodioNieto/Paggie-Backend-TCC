import { RequestMetrics } from './request-metrics';

describe('RequestMetrics', () => {
  it('percentis e contagem por classe de status', () => {
    const m = new RequestMetrics(100);
    for (let i = 1; i <= 100; i++) m.record(i, i <= 90 ? 200 : 500);
    expect(m.snapshot()).toEqual({
      sample: 100,
      p50: 51,
      p95: 96,
      p99: 100,
      statuses: { '2xx': 90, '5xx': 10 },
    });
  });

  it('janela circular guarda só as últimas N', () => {
    const m = new RequestMetrics(3);
    [1000, 1, 2, 3].forEach((ms) => m.record(ms, 200));
    expect(m.snapshot()).toMatchObject({ sample: 3, p99: 3 });
  });

  it('vazio não quebra', () => {
    expect(new RequestMetrics().snapshot()).toMatchObject({
      sample: 0,
      p95: 0,
    });
  });
});
