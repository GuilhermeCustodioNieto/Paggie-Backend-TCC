import { ConflictException } from '@nestjs/common';
import { quoteFreight } from '../freight/freight-calculator';
import { OrderStatus } from './entities/order.entity';

/** Linha do carrinho já com o produto travado (FOR UPDATE) na transação. */
export interface CheckoutLine {
  quantity: number;
  product: {
    id: string;
    name: string;
    price: number;
    quantity: number; // estoque
    height?: number | null;
    width?: number | null;
    weight?: number | null;
    business: { id: string; name: string; status: string };
  };
}

export interface OrderPlan {
  businessId: string;
  lines: CheckoutLine[];
  productsTotal: number;
  freight: number;
  totalAmount: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Divide o carrinho em um pedido por negócio [B05], conferindo o estoque [B06]
 * e calculando o frete de cada envio no servidor [S15/B07]. O preço vem do
 * produto agora, não do que ficou gravado no carrinho.
 */
export function planCheckout(lines: CheckoutLine[], cep: string): OrderPlan[] {
  const wanted = new Map<string, number>();
  for (const line of lines) {
    wanted.set(
      line.product.id,
      (wanted.get(line.product.id) ?? 0) + line.quantity,
    );
  }
  for (const line of lines) {
    const { product } = line;
    if (product.business.status === 'BLOCKED') {
      throw new ConflictException(
        `A loja ${product.business.name} não está vendendo no momento`,
      );
    }
    if ((wanted.get(product.id) ?? 0) > product.quantity) {
      throw new ConflictException(
        `Estoque insuficiente para ${product.name} (disponível: ${product.quantity})`,
      );
    }
  }

  const byBusiness = new Map<string, CheckoutLine[]>();
  for (const line of lines) {
    const id = line.product.business.id;
    byBusiness.set(id, [...(byBusiness.get(id) ?? []), line]);
  }

  return [...byBusiness.entries()].map(([businessId, group]) => {
    const productsTotal = round2(
      group.reduce((acc, l) => acc + Number(l.product.price) * l.quantity, 0),
    );
    const freight = quoteFreight(cep, group).price;
    return {
      businessId,
      lines: group,
      productsTotal,
      freight,
      totalAmount: round2(productsTotal + freight),
    };
  });
}

/** Transições permitidas do pedido. Estados finais não saem do lugar. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
  [OrderStatus.PAID]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) return;
  if (!ORDER_TRANSITIONS[from].includes(to)) {
    throw new ConflictException(
      `Pedido ${describeStatus(from)} não pode passar para ${describeStatus(to)}`,
    );
  }
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'pendente',
  [OrderStatus.PAID]: 'pago',
  [OrderStatus.SHIPPED]: 'enviado',
  [OrderStatus.DELIVERED]: 'entregue',
  [OrderStatus.CANCELLED]: 'cancelado',
};

export const describeStatus = (status: OrderStatus) => STATUS_LABEL[status];

const brl = (value: number) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Normaliza um telefone brasileiro para o formato do wa.me (55 + DDD + número). */
export function toWhatsAppNumber(
  phone: string | null | undefined,
): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55'))
    return digits;
  return null;
}

/** Link do WhatsApp do vendedor com o resumo do pedido já escrito. */
export function buildWhatsAppUrl(
  phone: string | null | undefined,
  order: {
    id: string;
    items: { name: string; quantity: number; unitPrice: number }[];
    freight: number;
    totalAmount: number;
  },
): string | null {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  const lines = [
    `Olá! Fiz o pedido #${order.id.slice(0, 8)} pela Paggie:`,
    ...order.items.map(
      (i) => `• ${i.quantity}x ${i.name} — ${brl(i.unitPrice * i.quantity)}`,
    ),
    `Frete: ${brl(order.freight)}`,
    `Total: ${brl(order.totalAmount)}`,
  ];
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`;
}
