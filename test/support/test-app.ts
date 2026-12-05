import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MailerService } from '@nestjs-modules/mailer';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { API_PREFIX, configureApp } from '../../src/config/configure-app';
import { resetDatabase } from './database';
import { Factories } from './factories';
import { InMemoryMailer } from './in-memory-mailer';
import { AuthHelper } from './auth';
import { FakePaymentGateway } from './fake-payment-gateway';
import { MemoryStorage } from '../../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../../src/storage/storage';
import { PAYMENT_GATEWAY } from '../../src/payments/gateway/payment-gateway';

export interface TestApp {
  app: INestApplication;
  dataSource: DataSource;
  mailer: InMemoryMailer;
  /** Mercado Pago falso: `t.payments.pay({...})` e `t.payments.lastPreference()`. */
  payments: FakePaymentGateway;
  /** Storage de imagens em memória: `t.storage.objects`. */
  storage: MemoryStorage;
  factories: Factories;
  auth: AuthHelper;
  /** Cliente HTTP já com o prefixo `/api`: `api().get('/users')`. */
  api: () => ApiClient;
  reset: () => Promise<void>;
  /** SQL parametrizado ($1, $2…) com linhas tipadas, para asserções no banco. */
  sql: <T = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ) => Promise<T[]>;
  close: () => Promise<void>;
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type ApiClient = Record<Method, (path: string) => request.Test>;

/**
 * Sobe a API completa (AppModule + configureApp, igual a produção) contra o
 * banco de teste, com e-mail em memória.
 */
export async function createTestApp(): Promise<TestApp> {
  const mailer = new InMemoryMailer();
  const payments = new FakePaymentGateway();
  const storage = new MemoryStorage();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailerService)
    .useValue(mailer)
    .overrideProvider(PAYMENT_GATEWAY)
    .useValue(payments)
    .overrideProvider(OBJECT_STORAGE)
    .useValue(storage)
    .compile();

  const app = moduleRef.createNestApplication({ logger: ['error'] });
  configureApp(app);
  await app.init();

  const dataSource = app.get(DataSource);
  const server = app.getHttpServer() as App;

  const api = (): ApiClient => {
    const agent = request(server);
    const prefixed = (method: Method) => (path: string) =>
      agent[method](`/${API_PREFIX}${path}`);
    return {
      get: prefixed('get'),
      post: prefixed('post'),
      put: prefixed('put'),
      patch: prefixed('patch'),
      delete: prefixed('delete'),
    };
  };

  const factories = new Factories(dataSource);
  const auth = new AuthHelper(api, factories);

  return {
    app,
    dataSource,
    mailer,
    payments,
    storage,
    factories,
    auth,
    api,
    reset: async () => {
      mailer.clear();
      payments.clear();
      storage.clear();
      await resetDatabase(dataSource);
    },
    sql: <T>(text: string, params: unknown[] = []) =>
      dataSource.query<T[]>(text, params),
    close: () => app.close(),
  };
}
