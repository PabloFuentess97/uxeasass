import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  purchaseTotal,
  summarizeMonth,
  isUpcomingRenewal,
  renewalWindow,
} from '../src/lib/purchases/calculations';
import {
  supplierSchema,
  purchaseSchema,
  subscriptionSchema,
} from '../src/lib/purchases/validation';
test('total con IVA e IRPF, sin redondeos monetarios', () => {
  assert.equal(purchaseTotal(10000, 2100, 1500), 10600);
  assert.equal(purchaseTotal(0, 0), 0);
  assert.throws(() => purchaseTotal(100, 0, 101));
  assert.throws(() => purchaseTotal(Number.MAX_SAFE_INTEGER, 1));
});
test('resumen mensual excluye otros meses y borrados y agrupa por categoría', () => {
  const invoice = {
    issueDate: '2026-12-01',
    baseCents: 10000,
    vatCents: 2100,
    totalCents: 10600,
    category: 'software',
  };
  const summary = summarizeMonth(
    [
      invoice,
      { ...invoice, category: 'hosting' },
      { ...invoice, issueDate: '2027-01-01' },
      { ...invoice, deletedAt: new Date() },
    ],
    '2026-12',
  );
  assert.deepEqual(summary, {
    baseCents: 20000,
    vatCents: 4200,
    totalCents: 21200,
    byCategory: {
      software: { baseCents: 10000, vatCents: 2100, totalCents: 10600 },
      hosting: { baseCents: 10000, vatCents: 2100, totalCents: 10600 },
    },
  });
  assert.equal(summarizeMonth([], '2026-01').totalCents, 0);
  assert.throws(() => summarizeMonth([], '2026-13'));
});
test('renovaciones activas: límites inclusivos y cambio de año', () => {
  assert.deepEqual(renewalWindow(30, '2026-12-15'), { start: '2026-12-15', end: '2027-01-14' });
  const active = { status: 'active', nextBillingAt: '2026-12-15' };
  assert.equal(isUpcomingRenewal(active, 30, '2026-12-15'), true);
  assert.equal(
    isUpcomingRenewal({ ...active, nextBillingAt: '2027-01-14' }, 30, '2026-12-15'),
    true,
  );
  for (const row of [
    { ...active, status: 'paused' },
    { ...active, status: 'cancelled' },
    { ...active, deletedAt: new Date() },
    { ...active, nextBillingAt: '2026-12-14' },
    { ...active, nextBillingAt: '2027-01-15' },
  ])
    assert.equal(isUpcomingRenewal(row, 30, '2026-12-15'), false);
  assert.throws(() => renewalWindow(-1));
});
test('validación de CIF opcional, fechas reales e importes', () => {
  assert.equal(supplierSchema.safeParse({ name: 'Proveedor', cif: '' }).success, true);
  assert.equal(supplierSchema.safeParse({ name: 'Proveedor', cif: 'B12345678' }).success, false);
  assert.equal(supplierSchema.safeParse({ name: 'Proveedor', cif: '12345678Z' }).success, true);
  const invoice = {
    supplierId: '00000000-0000-4000-8000-000000000001',
    number: 'F-1',
    issueDate: '2026-02-28',
    baseCents: 10000,
    vatCents: 2100,
  };
  assert.equal(purchaseSchema.safeParse(invoice).success, true);
  for (const change of [
    { issueDate: '2026-02-30' },
    { dueDate: '2026-02-01' },
    { baseCents: -1 },
    { totalCents: 1 },
    { irpfCents: 12101 },
  ])
    assert.equal(purchaseSchema.safeParse({ ...invoice, ...change }).success, false);
  assert.equal(
    subscriptionSchema.safeParse({
      supplierId: invoice.supplierId,
      name: 'Licencia',
      costCents: 100,
      nextBillingAt: '2026-02-30',
    }).success,
    false,
  );
});
test('entrada en euros conserva céntimos exactos', async () => {
  const { eurosToCents } = await import('../src/lib/purchases/calculations');
  assert.equal(eurosToCents('10.01'), 1001);
  assert.equal(eurosToCents('0,29'), 29);
  assert.equal(eurosToCents('100'), 10000);
  for (const value of ['-1', '1.001', '', '1e3', 'NaN']) assert.throws(() => eurosToCents(value));
});
