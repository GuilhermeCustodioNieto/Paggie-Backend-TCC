/** Item cobrado no checkout (valores em BRL). */
export interface GatewayItem {
  id: string;
  title: string;
  quantity: number;
  unitPrice: number;
}

export interface CreatePreferenceInput {
  externalReference: string;
  items: GatewayItem[];
  payerEmail: string;
  backUrls: { success: string; failure: string; pending: string };
  notificationUrl?: string;
}

export interface GatewayPreference {
  id: string;
  initPoint: string;
}

/** Pagamento como o provedor informa (consultado após o webhook). */
export interface GatewayPayment {
  id: string;
  status: string;
  externalReference: string | null;
  amount: number;
}

/**
 * Fronteira com o provedor de pagamento. A API fala só com esta interface;
 * os testes injetam um fake (test/support/fake-payment-gateway.ts).
 */
export interface PaymentGateway {
  readonly enabled: boolean;
  createPreference(input: CreatePreferenceInput): Promise<GatewayPreference>;
  getPayment(id: string): Promise<GatewayPayment>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
