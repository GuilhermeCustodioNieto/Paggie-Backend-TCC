import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination';
import { OrderStatus } from '../entities/order.entity';

export const ORDER_SCOPES = ['sales', 'purchases'] as const;
export type OrderScope = (typeof ORDER_SCOPES)[number];

/** `?page&limit&status` — listagens de pedidos paginadas no banco [E1.6]. */
export class ListOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  /** `sales`: pedidos das lojas do usuário; `purchases`: só as compras; vazio: ambos. */
  @ApiPropertyOptional({ enum: ORDER_SCOPES })
  @IsOptional()
  @IsIn(ORDER_SCOPES)
  scope?: OrderScope;
}
