import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { UserModule } from './user/user.module';
import { DatabaseModule } from './database.module';
import { AdminModule } from './admin/admin.module';
import { EmailModule } from './email/email.module';
import { SellerModule } from './seller/seller.module';
import { PlansModule } from './plans/plans.module';
import { AccessLevelModule } from './access-level/access-level.module';
import { ProductsModule } from './products/products.module';
import { OrderItemModule } from './order-item/order-item.module';
import { OrdersModule } from './orders/orders.module';
import { ReviewModule } from './review/review.module';
import { ReportModule } from './report/report.module';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './config/security/JwtAuthGuard';
import { StatusGuard } from './config/security/StatusGuard';
import { RolesGuard } from './config/security/RolesGuard';
import { SecurityModule } from './config/security/security.module';
import { AuthModule } from './auth/auth.module';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import {
  DEFAULT_RATE_LIMIT,
  isRateLimitDisabled,
} from './config/security/rate-limit';
import { FreightModule } from './freight/freight.module';
import { CartModule } from './cart/cart.module';
import { CartItemsModule } from './cart-items/cart-items.module';
import { PagesModule } from './pages/pages.module';
import { ComponentsModule } from './components/components.module';
import { BusinessModule } from './business/business.module';
import { CategoryModule } from './category/category.module';
import { BusinessEvaluationModule } from './business-evaluation/business-evaluation.module';
import { BusinessReportModule } from './business-report/business-report.module';
import { SiteModule } from './site/site.module';
import { ComponentDataModule } from './component-data/component-data.module';
import { PaggieReviewsModule } from './paggie-reviews/paggie-reviews.module';
import { ProductReviewsModule } from './product-reviews/product-reviews.module';
import { configModuleOptions } from './config/env.validation';
import { PaymentsModule } from './payments/payments.module';
import { StorageModule } from './storage/storage.module';
import { HealthModule } from './health/health.module';
import { ModerationModule } from './moderation/moderation.module';
import { ChatModule } from './chat/chat.module';
import { CacheModule } from './cache/cache.module';
import { RedisThrottlerStorage } from './cache/redis-throttler.storage';
import { RequestLoggerMiddleware } from './config/observability/request-logger.middleware';

@Module({
  imports: [
    ConfigModule.forRoot(configModuleOptions),
    DatabaseModule,
    StorageModule,
    HealthModule,
    ModerationModule,
    ChatModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
      }),
    }),
    CacheModule,
    ThrottlerModule.forRootAsync({
      imports: [CacheModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({
        throttlers: [DEFAULT_RATE_LIMIT],
        skipIf: isRateLimitDisabled,
        storage,
      }),
    }),
    SecurityModule,
    AuthModule,
    UserModule,
    AdminModule,
    EmailModule,
    SellerModule,
    PlansModule,
    AccessLevelModule,
    ProductsModule,
    OrderItemModule,
    OrdersModule,
    ReviewModule,
    ReportModule,
    FreightModule,
    CartModule,
    CartItemsModule,
    PagesModule,
    ComponentsModule,
    BusinessModule,
    CategoryModule,
    BusinessEvaluationModule,
    BusinessReportModule,
    SiteModule,
    ComponentDataModule,
    PaggieReviewsModule,
    ProductReviewsModule,
    PaymentsModule,
  ],
  providers: [
    // Ordem importa: rate limit → Jwt (popula request.user) → Status → Roles [B02]
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: StatusGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*path');
  }
}
