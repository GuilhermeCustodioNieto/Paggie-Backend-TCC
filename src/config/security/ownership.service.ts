import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, EntityTarget, ObjectLiteral } from 'typeorm';
import { Address } from 'src/user/entities/address.entity';
import { BusinessEvaluation } from 'src/business-evaluation/entities/business-evaluation.entity';
import { BusinessReport } from 'src/business-report/entities/business-report.entity';
import { Business } from 'src/business/entities/business.entity';
import { CartItem } from 'src/cart-items/entities/cart-item.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { ComponentData } from 'src/component-data/entities/component-data.entity';
import { Component } from 'src/components/entities/component.entity';
import { OrderItem } from 'src/order-item/entities/order-item.entity';
import { Order } from 'src/orders/entities/order.entity';
import { Page } from 'src/pages/entities/page.entity';
import { ProductReview } from 'src/product-reviews/entities/product-review.entity';
import { Product } from 'src/products/entities/product.entity';
import { Report } from 'src/report/entities/report.entity';
import { Review } from 'src/review/entities/review.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Site } from 'src/site/entities/site.entity';
import { User } from 'src/user/entities/user.entity';
import { AuthUser, isAdmin } from './auth-user';

const SELLER_CHAIN = ['seller', 'user'];
const BUSINESS_CHAIN = ['business', ...SELLER_CHAIN];
const SITE_CHAIN = ['site', ...BUSINESS_CHAIN];
const PAGE_CHAIN = ['page', ...SITE_CHAIN];

/**
 * Caminho de relações de cada recurso até o usuário dono.
 * `null` = o próprio registro é o usuário.
 */
const OWNER_PATHS = {
  user: { entity: User, path: [] as string[] },
  seller: { entity: Seller, path: ['user'] },
  address: { entity: Address, path: ['user'] },
  cart: { entity: Cart, path: ['user'] },
  cartItem: { entity: CartItem, path: ['cart', 'user'] },
  /** Comprador do pedido. */
  order: { entity: Order, path: ['user'] },
  /** Vendedor dono do negócio que recebeu o pedido. */
  orderSeller: { entity: Order, path: BUSINESS_CHAIN },
  orderItem: { entity: OrderItem, path: ['order', 'user'] },
  business: { entity: Business, path: SELLER_CHAIN },
  site: { entity: Site, path: BUSINESS_CHAIN },
  page: { entity: Page, path: SITE_CHAIN },
  component: { entity: Component, path: PAGE_CHAIN },
  componentData: { entity: ComponentData, path: ['component', ...PAGE_CHAIN] },
  product: { entity: Product, path: BUSINESS_CHAIN },
  productReview: {
    entity: ProductReview,
    path: ['orderItem', 'order', 'user'],
  },
  review: { entity: Review, path: ['user'] },
  report: { entity: Report, path: ['user'] },
  businessEvaluation: { entity: BusinessEvaluation, path: ['valuer'] },
  businessReport: { entity: BusinessReport, path: ['author'] },
} satisfies Record<
  string,
  { entity: EntityTarget<ObjectLiteral>; path: string[] }
>;

export type OwnedResource = keyof typeof OWNER_PATHS;

/**
 * Regra única de autorização por recurso: **dono ou ADMIN**.
 * Recurso inexistente → 404; existe mas é de outro usuário → 403.
 */
@Injectable()
export class OwnershipService {
  constructor(private readonly dataSource: DataSource) {}

  /** ID do usuário dono do recurso, ou `undefined` se o recurso não existe. */
  async ownerOf(
    resource: OwnedResource,
    id: string | number,
  ): Promise<string | null | undefined> {
    const { entity, path } = OWNER_PATHS[resource];
    const isNumeric = typeof id === 'number' || /^\d+$/.test(String(id));
    if (!isNumeric && !isUUID(String(id))) return undefined;

    const qb = this.dataSource
      .createQueryBuilder(entity, 'r0')
      .where('r0.id = :id', { id });

    let alias = 'r0';
    path.forEach((relation, index) => {
      const next = `r${index + 1}`;
      qb.leftJoin(`${alias}.${relation}`, next);
      alias = next;
    });

    const row = await qb.select(`${alias}.id`, 'ownerId').getRawOne<{
      ownerId: string | null;
    }>();
    return row ? row.ownerId : undefined;
  }

  /** Lança 404/403 se `user` não for dono do recurso nem ADMIN. */
  async assert(
    user: AuthUser,
    resource: OwnedResource,
    id: string | number,
  ): Promise<void> {
    const ownerId = await this.ownerOf(resource, id);
    if (ownerId === undefined) {
      throw new NotFoundException('Recurso não encontrado');
    }
    if (isAdmin(user)) return;
    if (!ownerId || ownerId !== user.sub) {
      throw new ForbiddenException(
        'Você não tem permissão para acessar este recurso',
      );
    }
  }

  /** Igual a `assert`, mas aceita qualquer um dos recursos (ex.: comprador OU vendedor). */
  async assertAny(
    user: AuthUser,
    checks: Array<[OwnedResource, string | number]>,
  ): Promise<void> {
    let found = false;
    for (const [resource, id] of checks) {
      const ownerId = await this.ownerOf(resource, id);
      if (ownerId === undefined) continue;
      found = true;
      if (isAdmin(user) || ownerId === user.sub) return;
    }
    if (!found) throw new NotFoundException('Recurso não encontrado');
    throw new ForbiddenException(
      'Você não tem permissão para acessar este recurso',
    );
  }

  /** Para rotas do próprio usuário com `:id` na URL. */
  assertSelf(user: AuthUser, userId: string): void {
    if (isAdmin(user) || user.sub === userId) return;
    throw new ForbiddenException(
      'Você não tem permissão para acessar este recurso',
    );
  }
}
