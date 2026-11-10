import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateProfitLoss, monthlyWindow } from '../src/lib/finance/calculations';
const now = new Date('2026-01-15T12:00:00Z');
const invoice = { issuedAt: '2026-01-01', status: 'issued', totalCents: 12100, vatCents: 2100 };
const purchase = {
  issueDate: '2026-01-31',
  totalCents: 6050,
  vatCents: 1050,
  category: 'software',
};
test('serie mensual cruza años, incluye meses vacíos y límites exactos', () => {
  const result = calculateProfitLoss(
    [invoice, { ...invoice, issuedAt: '2025-12-31' }, { ...invoice, issuedAt: '2026-02-01' }],
    [purchase],
    3,
    now,
  );
  assert.deepEqual(
    result.series.map((r) => r.month),
    ['2025-11', '2025-12', '2026-01'],
  );
  assert.equal(result.series[0]!.ingresos, 0);
  assert.equal(result.series[1]!.ingresos, 12100);
  assert.equal(result.summary.beneficio, 6050);
  assert.equal(result.summary.margen, 0.5);
  assert.equal(result.summary.ivaRepercutido, 2100);
  assert.equal(result.summary.ivaSoportado, 1050);
});
test('excluye draft/cancelled/sin fecha y compras borradas; agrupa categorías', () => {
  const result = calculateProfitLoss(
    [
      ...['issued', 'paid', 'overdue', 'draft', 'cancelled'].map((status) => ({
        ...invoice,
        status,
      })),
      { ...invoice, issuedAt: null },
    ],
    [purchase, purchase, { ...purchase, category: 'hosting' }, { ...purchase, deletedAt: now }],
    1,
    now,
  );
  assert.equal(result.summary.ingresos, 36300);
  assert.equal(result.summary.ivaRepercutido, 6300);
  assert.equal(result.summary.gastos, 18150);
  assert.deepEqual(result.expensesByCategory, [
    { category: 'software', totalCents: 12100 },
    { category: 'hosting', totalCents: 6050 },
  ]);
});
test('beneficio negativo y margen cero sin ingresos; valida ventana', () => {
  const result = calculateProfitLoss([], [purchase], 12, now);
  assert.equal(result.summary.beneficio, -6050);
  assert.equal(result.summary.margen, 0);
  assert.equal(
    calculateProfitLoss([{ ...invoice, totalCents: 100 }], [purchase], 1, now).summary.margen,
    -59.5,
  );
  assert.equal(result.series.length, 12);
  for (const invalid of [0, -1, 1.5, NaN, 121]) assert.throws(() => monthlyWindow(invalid));
});
