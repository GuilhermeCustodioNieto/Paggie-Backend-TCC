import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from './entities/payment.entity';

// IMPORTAÇÃO CORRETA
import { MercadoPagoConfig, Preference } from 'mercadopago';

@Injectable()
export class PaymentsService {
  mp: MercadoPagoConfig;

  constructor(@InjectRepository(Payment) private repo: Repository<Payment>) {
    this.mp = new MercadoPagoConfig({
      accessToken: process.env.MP_ACCESS_TOKEN
        ? process.env.MP_ACCESS_TOKEN
        : '',
    });
  }

  async createCheckout(items, email) {
    const pref = await new Preference(this.mp).create({
      body: {
        items: items.map((i) => ({
          title: i.title,
          quantity: i.quantity,
          unit_price: i.price,
          currency_id: 'BRL',
        })),

        payer: { email },

        payment_methods: {
          installments: 12,
        },

        back_urls: {
          success: 'http://localhost:3000/sucesso',
          failure: 'http://localhost:3000/falha',
          pending: 'http://localhost:3000/pendente',
        },

        auto_return: 'approved',
      },
    });

    await this.repo.save({
      preferenceId: pref.id,
      status: 'pending',
      email,
      items,
      total: items.reduce((acc, i) => acc + i.price * i.quantity, 0),
    });

    return {
      preference_id: pref.id,
      init_point: pref.init_point,
    };
  }
}
