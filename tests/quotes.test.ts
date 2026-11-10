import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuoteSchema } from '../src/lib/quotes/validation';
import { quoteTotals } from '../src/lib/quotes/totals';

const input = {
  customerId: 'b20ae617-26f1-4511-ac4f-6f69615421d8',
  title: ' Oferta ',
  items: [
    {
      description: 'Servicio',
      quantity: '1.5',
      unitPriceCents: '12501',
      vatRate: '21',
      irpfRate: '15',
    },
  ],
};
test('valida oferta con fechas y notas opcionales y conserva impuestos', () => {
  const parsed = createQuoteSchema.parse(input);
  assert.equal(parsed.validUntil, null);
  assert.equal(parsed.title, 'Oferta');
  assert.equal(parsed.items[0]?.irpfRate, 15);
  assert.equal(createQuoteSchema.safeParse({ ...input, validUntil: '2026-02-30' }).success, false);
});
test('rechaza importes y precisión que no caben en las líneas comerciales', () => {
  for (const patch of [
    { quantity: 0 },
    { quantity: 1.001 },
    { unitPriceCents: '' },
    { unitPriceCents: -1 },
    { vatRate: 101 },
    { irpfRate: -1 },
    { vatRate: 21.001 },
  ]) {
    assert.equal(
      createQuoteSchema.safeParse({ ...input, items: [{ ...input.items[0], ...patch }] }).success,
      false,
    );
  }
  assert.equal(createQuoteSchema.safeParse({ ...input, items: [] }).success, false);
});
test('redondea base, IVA e IRPF por línea igual que las facturas', () => {
  assert.deepEqual(quoteTotals(createQuoteSchema.parse(input).items), {
    subtotalCents: 18752,
    vatCents: 3938,
    irpfCents: 2813,
    totalCents: 19877,
  });
  assert.deepEqual(
    quoteTotals([
      { quantity: 1, unitPriceCents: 3, vatRate: 21, irpfRate: 0 },
      { quantity: 1, unitPriceCents: 3, vatRate: 21, irpfRate: 0 },
    ]),
    { subtotalCents: 6, vatCents: 2, irpfCents: 0, totalCents: 8 },
  );
});
