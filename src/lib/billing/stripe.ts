import 'server-only';
import Stripe from 'stripe';
import { env } from '@/lib/env';

let cached: Stripe | null = null;
export function getStripe(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  return (cached ??= new Stripe(env.STRIPE_SECRET_KEY, { timeout: 10000, maxNetworkRetries: 1 }));
}

export async function createPaymentLink(invoice: {
  id: string;
  number: string;
  totalCents: number;
  customerEmail: string;
}): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe || invoice.totalCents <= 0) return null;
  const panel = `${env.NEXT_PUBLIC_APP_URL}/area-cliente/facturas`;
  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      customer_email: invoice.customerEmail,
      allowed_payment_method_types: ['card'],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: invoice.totalCents,
            product_data: { name: `Factura ${invoice.number}` },
          },
        },
      ],
      success_url: `${panel}?pago=completado`,
      cancel_url: panel,
      metadata: { invoiceId: invoice.id, invoiceNumber: invoice.number },
    },
    { idempotencyKey: `invoice-checkout-${invoice.id}` },
  );
  if (!session.url) return null;
  const [{ db }, { invoices }, { eq }] = await Promise.all([
    import('@/lib/db'),
    import('@/lib/db/schema'),
    import('drizzle-orm'),
  ]);
  await db
    .update(invoices)
    .set({ paymentUrl: session.url, stripeCheckoutSessionId: session.id, updatedAt: new Date() })
    .where(eq(invoices.id, invoice.id));
  return session.url;
}
