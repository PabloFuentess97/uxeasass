import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('Stripe sin clave es noop; Resend sin clave también en producción', async () => {
  await import('./fixtures/contracts-hooks.cjs');
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.RESEND_API_KEY;
  Object.assign(process.env, { NODE_ENV: 'production' });
  const { getStripe, createPaymentLink } = await import('../src/lib/billing/stripe');
  assert.equal(getStripe(), null);
  const { POST } = await import('../src/app/api/webhooks/stripe/route');
  assert.equal(
    (
      await POST(
        new Request('http://localhost/api/webhooks/stripe', { method: 'POST', body: '{}' }),
      )
    ).status,
    503,
  );
  assert.equal(
    await createPaymentLink({
      id: 'noop',
      number: 'noop',
      totalCents: 100,
      customerEmail: 'noop@example.com',
    }),
    null,
  );
  const { sendEmail } = await import('../src/lib/email');
  assert.match((await sendEmail({ to: 'noop@example.com', subject: 'noop' })).id, /^noop-/);
});
