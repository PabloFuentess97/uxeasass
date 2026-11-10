import type Stripe from 'stripe';
import { z } from 'zod';

export async function processStripeEvent(
  event: Stripe.Event,
  markPaid: (
    invoiceId: string,
    actor: null,
    paidAt: Date,
    payment: {
      id: string;
      method: string;
      sessionId: string;
      totalCents: number;
      currency: string;
    },
  ) => Promise<unknown>,
) {
  if (event.type !== 'checkout.session.completed') return;
  const session = event.data.object;
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return;
  const invoiceId = session.metadata?.invoiceId;
  if (!z.uuid().safeParse(invoiceId).success) throw new Error('Referencia de factura inválida.');
  const paymentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id;
  if (!paymentId || session.amount_total == null || !session.currency)
    throw new Error('Pago incompleto.');
  await markPaid(invoiceId!, null, new Date(event.created * 1000), {
    id: paymentId,
    method: 'stripe:card',
    sessionId: session.id,
    totalCents: session.amount_total,
    currency: session.currency,
  });
}
