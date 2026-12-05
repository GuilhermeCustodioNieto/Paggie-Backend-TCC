import {
  CreatePreferenceInput,
  GatewayPayment,
  GatewayPreference,
  PaymentGateway,
} from '../../src/payments/gateway/payment-gateway';

/**
 * Mercado Pago de mentira: guarda as preferências criadas e devolve os
 * pagamentos que o teste registrar com `pay()`. Nada sai da máquina.
 */
export class FakePaymentGateway implements PaymentGateway {
  enabled = true;
  readonly preferences: CreatePreferenceInput[] = [];
  private readonly payments = new Map<string, GatewayPayment>();
  private sequence = 0;

  createPreference(input: CreatePreferenceInput): Promise<GatewayPreference> {
    this.preferences.push(input);
    const id = `pref-${++this.sequence}`;
    return Promise.resolve({ id, initPoint: `https://mp.test/checkout/${id}` });
  }

  getPayment(id: string): Promise<GatewayPayment> {
    const payment = this.payments.get(id);
    if (!payment)
      return Promise.reject(new Error(`Pagamento ${id} inexistente`));
    return Promise.resolve(payment);
  }

  /** Registra um pagamento no "provedor" (o webhook depois o consulta). */
  pay(payment: Omit<GatewayPayment, 'id'> & { id?: string }): GatewayPayment {
    const full = {
      ...payment,
      id: payment.id ?? String(1000 + ++this.sequence),
    };
    this.payments.set(full.id, full);
    return full;
  }

  lastPreference(): CreatePreferenceInput | undefined {
    return this.preferences.at(-1);
  }

  clear(): void {
    this.preferences.length = 0;
    this.payments.clear();
    this.enabled = true;
  }
}
