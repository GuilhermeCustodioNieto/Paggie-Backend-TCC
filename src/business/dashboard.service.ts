import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class DashboardQueryDto {
  @ApiPropertyOptional({ default: 30, minimum: 1, maximum: 365 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days: number = 30;
}

export interface SellerDashboard {
  periodDays: number;
  /** Pedidos pagos no período (PAID, SHIPPED, DELIVERED). */
  revenue: number;
  /** Já liberado: entregue e confirmado pelo comprador [B09]. */
  released: number;
  /** Pago, aguardando entrega/confirmação. */
  awaitingRelease: number;
  orders: Record<string, number>;
  toShip: number;
  averageTicket: number | null;
  salesByDay: { date: string; orders: number; revenue: number }[];
  topProducts: {
    id: string;
    name: string;
    quantity: number;
    revenue: number;
  }[];
  lowStock: { id: string; name: string; quantity: number }[];
  rating: { average: number | null; count: number };
  favorites: number;
}

const PAID = `('PAID','SHIPPED','DELIVERED')`;
const LOW_STOCK = 3;

/** Métricas do painel do vendedor; consultas agregadas, sem carregar pedidos. */
@Injectable()
export class DashboardService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async forBusiness(
    businessId: string,
    days: number,
  ): Promise<SellerDashboard> {
    const since = new Date(Date.now() - days * 86_400_000);
    const p = [businessId, since];
    const [totals, byStatus, byDay, top, low, rating, favorites] =
      await Promise.all([
        this.db.query<
          { revenue: string; released: string; paid_orders: string }[]
        >(
          `SELECT COALESCE(SUM(total_amount) FILTER (WHERE status IN ${PAID}), 0) AS revenue,
                COALESCE(SUM(total_amount) FILTER (WHERE status = 'DELIVERED'), 0) AS released,
                COUNT(*) FILTER (WHERE status IN ${PAID}) AS paid_orders
           FROM tb_orders WHERE business_id = $1 AND created_at >= $2`,
          p,
        ),
        this.db.query<{ status: string; count: string }[]>(
          `SELECT status, COUNT(*) AS count FROM tb_orders
          WHERE business_id = $1 AND created_at >= $2 GROUP BY status`,
          p,
        ),
        this.db.query<{ date: string; orders: string; revenue: string }[]>(
          `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS date,
                COUNT(*) AS orders, SUM(total_amount) AS revenue
           FROM tb_orders
          WHERE business_id = $1 AND created_at >= $2 AND status IN ${PAID}
          GROUP BY 1 ORDER BY 1`,
          p,
        ),
        this.db.query<
          { id: string; name: string; quantity: string; revenue: string }[]
        >(
          `SELECT pr.id, pr.name, SUM(i.quantidade) AS quantity,
                SUM(i.quantidade * i."precoUnitario") AS revenue
           FROM order_items i
           JOIN tb_orders o ON o.id = i.order_id
           JOIN tb_products pr ON pr.id = i.product_id
          WHERE o.business_id = $1 AND o.created_at >= $2 AND o.status IN ${PAID}
          GROUP BY pr.id, pr.name ORDER BY quantity DESC, revenue DESC LIMIT 5`,
          p,
        ),
        this.db.query<{ id: string; name: string; quantity: number }[]>(
          `SELECT id, name, quantidade AS quantity FROM tb_products
          WHERE "businessId" = $1 AND quantidade <= $2 ORDER BY quantidade, name LIMIT 10`,
          [businessId, LOW_STOCK],
        ),
        this.db.query<{ average: string | null; count: string }[]>(
          `SELECT AVG(note) AS average, COUNT(*) AS count
           FROM "business-evaluation" WHERE "businessId" = $1`,
          [businessId],
        ),
        this.db.query<{ count: string }[]>(
          'SELECT COUNT(*) AS count FROM tb_favorite_businesses WHERE business_id = $1',
          [businessId],
        ),
      ]);

    const orders = Object.fromEntries(
      byStatus.map((r) => [r.status, Number(r.count)]),
    );
    const revenue = Number(totals[0].revenue);
    const released = Number(totals[0].released);
    const paidOrders = Number(totals[0].paid_orders);
    return {
      periodDays: days,
      revenue,
      released,
      awaitingRelease: round(revenue - released),
      orders,
      toShip: orders.PAID ?? 0,
      averageTicket: paidOrders ? round(revenue / paidOrders) : null,
      salesByDay: byDay.map((r) => ({
        date: r.date,
        orders: Number(r.orders),
        revenue: Number(r.revenue),
      })),
      topProducts: top.map((r) => ({
        id: r.id,
        name: r.name,
        quantity: Number(r.quantity),
        revenue: Number(r.revenue),
      })),
      lowStock: low,
      rating: {
        average:
          rating[0].average === null
            ? null
            : round(Number(rating[0].average), 1),
        count: Number(rating[0].count),
      },
      favorites: Number(favorites[0].count),
    };
  }
}

const round = (n: number, digits = 2) =>
  Math.round(n * 10 ** digits) / 10 ** digits;
