import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MercadoPagoConfig,
  Payment as MpPayment,
  Preference,
} from 'mercadopago';
import {
  CreatePreferenceInput,
  GatewayPayment,
  GatewayPreference,
  PaymentGateway,
} from './payment-gateway';

/** Checkout Pro do Mercado Pago (SDK oficial). */
@Injectable()
export class MercadoPagoGateway implements PaymentGateway {
  private readonly client?: MercadoPagoConfig;

  constructor(config: ConfigService) {
    const accessToken = config.get<string>('MP_ACCESS_TOKEN');
    if (accessToken) {
      this.client = new MercadoPagoConfig({
        accessToken,
        options: { timeout: 10_000 },
      });
    }
  }

  get enabled(): boolean {
    return Boolean(this.client);
  }

  private get mp(): MercadoPagoConfig {
    if (!this.client) throw new Error('Mercado Pago não configurado');
    return this.client;
  }

  async createPreference(
    input: CreatePreferenceInput,
  ): Promise<GatewayPreference> {
    const preference = await new Preference(this.mp).create({
      body: {
        external_reference: input.externalReference,
        items: input.items.map((item) => ({
          id: item.id,
          title: item.title,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          currency_id: 'BRL',
        })),
        payer: { email: input.payerEmail },
        back_urls: input.backUrls,
        auto_return: 'approved',
        notification_url: input.notificationUrl,
        payment_methods: { installments: 12 },
      },
    });
    if (!preference.id || !preference.init_point) {
      throw new Error('Resposta inválida do Mercado Pago');
    }
    return { id: preference.id, initPoint: preference.init_point };
  }

  async getPayment(id: string): Promise<GatewayPayment> {
    const payment = await new MpPayment(this.mp).get({ id });
    return {
      id: String(payment.id),
      status: payment.status ?? 'unknown',
      externalReference: payment.external_reference ?? null,
      amount: Number(payment.transaction_amount ?? 0),
    };
  }
}
