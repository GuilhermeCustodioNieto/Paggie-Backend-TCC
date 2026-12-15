import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  it('converte os agregados do banco (strings) em números e calcula ticket e liberação', async () => {
    const answers = [
      [{ revenue: '300.00', released: '100.00', paid_orders: '3' }],
      [
        { status: 'PAID', count: '2' },
        { status: 'DELIVERED', count: '1' },
      ],
      [{ date: '2026-12-01', orders: '3', revenue: '300.00' }],
      [{ id: 'p1', name: 'Bolo', quantity: '4', revenue: '200.00' }],
      [{ id: 'p2', name: 'Torta', quantity: 1 }],
      [{ average: '4.333', count: '3' }],
      [{ count: '7' }],
    ];
    const db = { query: jest.fn(() => Promise.resolve(answers.shift())) };
    const service = new DashboardService(db as never);

    const res = await service.forBusiness('b1', 30);

    expect(res).toEqual({
      periodDays: 30,
      revenue: 300,
      released: 100,
      awaitingRelease: 200,
      orders: { PAID: 2, DELIVERED: 1 },
      toShip: 2,
      averageTicket: 100,
      salesByDay: [{ date: '2026-12-01', orders: 3, revenue: 300 }],
      topProducts: [{ id: 'p1', name: 'Bolo', quantity: 4, revenue: 200 }],
      lowStock: [{ id: 'p2', name: 'Torta', quantity: 1 }],
      rating: { average: 4.3, count: 3 },
      favorites: 7,
    });
    // todas as consultas são parametrizadas pelo negócio
    for (const call of db.query.mock.calls as unknown as [string, unknown[]][])
      expect(call[1][0]).toBe('b1');
  });

  it('sem vendas: ticket médio e nota nulos', async () => {
    const answers = [
      [{ revenue: '0', released: '0', paid_orders: '0' }],
      [],
      [],
      [],
      [],
      [{ average: null, count: '0' }],
      [{ count: '0' }],
    ];
    const db = { query: jest.fn(() => Promise.resolve(answers.shift())) };
    const res = await new DashboardService(db as never).forBusiness('b1', 7);
    expect(res).toMatchObject({
      averageTicket: null,
      toShip: 0,
      rating: { average: null, count: 0 },
    });
  });
});
