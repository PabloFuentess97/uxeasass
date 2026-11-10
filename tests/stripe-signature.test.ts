import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('Webhook rechaza firma inválida', async () => {
  await import('./fixtures/contracts-hooks.cjs');
  process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_fixture';
  const { POST } = await import('../src/app/api/webhooks/stripe/route');
  const response = await POST(
    new Request('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      body: '{}',
      headers: { 'stripe-signature': 'invalid' },
    }),
  );
  assert.equal(response.status, 400);
});
