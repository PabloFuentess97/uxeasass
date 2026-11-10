import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type Stripe from 'stripe';

test('Emisión tolera fallo real de email; webhook concurrente es idempotente y valida importe', async (t) => {
  await import('./fixtures/contracts-hooks.cjs');
  await import('./fixtures/email-failure.cjs');
  process.env.RESEND_API_KEY = 're_fixture';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_fixture';
  // Evitar subir PDFs de prueba al almacenamiento configurado.
  delete process.env.S3_ENDPOINT;
  const { getStripe } = await import('../src/lib/billing/stripe');
  const stripe = getStripe()!;
  t.mock.method(
    stripe.checkout.sessions,
    'create',
    async (params: Stripe.Checkout.SessionCreateParams, options?: Stripe.RequestOptions) => {
      assert.equal(params.mode, 'payment');
      assert.equal(params.customer_email, 'billing@example.com');
      assert.equal(params.line_items?.[0]?.price_data?.unit_amount, 1210);
      assert.equal(params.line_items?.[0]?.price_data?.currency, 'eur');
      assert.ok(params.metadata?.invoiceId);
      assert.equal(options?.idempotencyKey, `invoice-checkout-${params.metadata?.invoiceId}`);
      return { id: 'cs_fixture', url: 'https://checkout.stripe.com/c/pay/fixture' };
    },
  );
  const { db } = await import('../src/lib/db');
  const { invoices, invoiceLines, auditLog, customers } = await import('../src/lib/db/schema');
  const { eq, inArray } = await import('drizzle-orm');
  const { createSelfBuiltProvider, markInvoicePaid } =
    await import('../src/lib/billing/self-built');
  const { processStripeEvent } = await import('../src/lib/billing/stripe-webhook');
  const customerId = randomUUID();
  let invoiceId: string | undefined;
  try {
    await db.insert(customers).values({
      id: customerId,
      cif: `TEST-${customerId}`,
      legalName: 'Prueba cobros',
      emailBilling: 'billing@example.com',
      addressLine1: 'Calle prueba',
      postalCode: '18001',
      city: 'Granada',
      province: 'Granada',
    });
    const provider = createSelfBuiltProvider();
    const draft = await provider.createDraft(
      {
        customerId,
        lines: [{ description: 'Prueba', quantity: 1, unitPriceCents: 1000, vatRate: 21 }],
      },
      null,
    );
    invoiceId = draft.id;
    const issued = await provider.issue(invoiceId, null);
    assert.equal(issued.status, 'issued');
    const [linked] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
    assert.equal(linked?.paymentUrl, 'https://checkout.stripe.com/c/pay/fixture');
    assert.equal(linked?.stripeCheckoutSessionId, 'cs_fixture');
    assert.equal((globalThis as Record<string, unknown>).__emailAttempts, 1);
    await db
      .update(invoices)
      .set({ stripeCheckoutSessionId: 'cs_fixture' })
      .where(eq(invoices.id, invoiceId));
    const event = {
      type: 'checkout.session.completed',
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          id: 'cs_fixture',
          mode: 'payment',
          payment_status: 'paid',
          payment_intent: 'pi_fixture',
          metadata: { invoiceId },
          amount_total: 1210,
          currency: 'eur',
        },
      },
    } as unknown as Stripe.Event;
    const wrong = structuredClone(event);
    (wrong.data.object as Stripe.Checkout.Session).amount_total = 1;
    await assert.rejects(processStripeEvent(wrong, markInvoicePaid), /coincide/);
    const { POST } = await import('../src/app/api/webhooks/stripe/route');
    const payload = JSON.stringify(event);
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_fixture' });
    const deliver = () =>
      POST(
        new Request('http://localhost/api/webhooks/stripe', {
          method: 'POST',
          body: payload,
          headers: { 'stripe-signature': header },
        }),
      );
    const responses = await Promise.all([deliver(), deliver()]);
    assert.deepEqual(
      responses.map((response) => response.status),
      [200, 200],
    );
    assert.equal((await deliver()).status, 200);
    const [paid] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
    assert.equal(paid?.status, 'paid');
    assert.equal(paid?.paymentId, 'pi_fixture');
    assert.ok(paid?.paidAt);
    const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, invoiceId));
    assert.equal(audit.filter((row) => row.action === 'invoice.paid').length, 1);
    assert.equal((globalThis as Record<string, unknown>).__emailAttempts, 2);
  } finally {
    if (invoiceId) {
      await db.delete(auditLog).where(inArray(auditLog.entityId, [invoiceId]));
      await db.delete(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId));
      await db.delete(invoices).where(eq(invoices.id, invoiceId));
    }
    await db.delete(customers).where(eq(customers.id, customerId));
    await globalThis.__pgClient__?.end();
  }
});
