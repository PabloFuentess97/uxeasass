import { env } from '@/lib/env';
import { getStripe } from '@/lib/billing/stripe';
import { processStripeEvent } from '@/lib/billing/stripe-webhook';

export const runtime = 'nodejs';
export async function POST(req: Request) {
  const stripe = getStripe();
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET)
    return Response.json({ error: 'Stripe no configurado.' }, { status: 503 });
  const body = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      req.headers.get('stripe-signature') ?? '',
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return Response.json({ error: 'Firma inválida.' }, { status: 400 });
  }
  try {
    const { markInvoicePaid } = await import('@/lib/billing/self-built');
    await processStripeEvent(event, markInvoicePaid);
  } catch {
    // Un fallo transitorio debe reintentarse: nunca confirmar un pago sin persistirlo.
    console.error('[stripe:webhook] No se pudo registrar el pago.');
    return Response.json({ error: 'No se pudo registrar el pago.' }, { status: 500 });
  }
  return Response.json({ received: true });
}
