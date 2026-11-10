import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createContractSchema, signContractSchema } from '../src/lib/contracts/validation';

const draft = {
  customerId: 'b20ae617-26f1-4511-ac4f-6f69615421d8',
  title: ' Mantenimiento web ',
  terms: ' Soporte y mantenimiento mensual. ',
  validFrom: '2026-01-01',
  validUntil: '2026-12-31',
  items: [{ description: 'Mantenimiento', quantity: '1.50', unitPriceCents: '5000' }],
};

test('normaliza texto e importes sin perder decimales de cantidad', () => {
  const parsed = createContractSchema.parse(draft);
  assert.equal(parsed.title, 'Mantenimiento web');
  assert.equal(parsed.items[0]?.quantity, 1.5);
  assert.equal(parsed.items[0]?.unitPriceCents, 5000);
});
test('admite fechas opcionales y rechaza fechas imposibles o invertidas', () => {
  assert.equal(
    createContractSchema.parse({ ...draft, validFrom: '', validUntil: '' }).validFrom,
    null,
  );
  assert.equal(
    createContractSchema.safeParse({ ...draft, validFrom: '2026-02-30' }).success,
    false,
  );
  const result = createContractSchema.safeParse({ ...draft, validUntil: '2025-12-31' });
  assert.equal(result.success, false);
  if (!result.success)
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'validUntil'));
});
test('exige cliente, título, condiciones y al menos un servicio', () => {
  for (const patch of [
    { customerId: 'otro-cliente' },
    { title: ' ' },
    { terms: ' ' },
    { items: [] },
  ]) {
    assert.equal(createContractSchema.safeParse({ ...draft, ...patch }).success, false);
  }
});
test('rechaza cantidades negativas, precisión excesiva e importes inválidos', () => {
  for (const item of [
    { quantity: '0', unitPriceCents: 0 },
    { quantity: '-1', unitPriceCents: 100 },
    { quantity: '1.001', unitPriceCents: 100 },
    { quantity: 1, unitPriceCents: -1 },
    { quantity: 1, unitPriceCents: 1.5 },
    { quantity: 1, unitPriceCents: Number.MAX_SAFE_INTEGER },
  ])
    assert.equal(
      createContractSchema.safeParse({ ...draft, items: [{ description: 'Servicio', ...item }] })
        .success,
      false,
    );
});
test('limita el número de líneas y valida servicios vinculados', () => {
  assert.equal(
    createContractSchema.safeParse({
      ...draft,
      items: Array.from({ length: 101 }, () => draft.items[0]),
    }).success,
    false,
  );
  assert.equal(
    createContractSchema.safeParse({
      ...draft,
      items: [{ ...draft.items[0], serviceId: 'inválido' }],
    }).success,
    false,
  );
});
test('la firma exige consentimiento explícito, identificador y nombre completo', () => {
  const signature = { id: draft.customerId, name: ' María Pérez ', consent: 'on' };
  assert.equal(signContractSchema.parse(signature).name, 'María Pérez');
  for (const patch of [
    { consent: null },
    { consent: 'false' },
    { name: ' ' },
    { id: 'inválido' },
  ]) {
    assert.equal(signContractSchema.safeParse({ ...signature, ...patch }).success, false);
  }
});

test('admite omitir las fechas y exige precio explícito, incluido cero', () => {
  const { validFrom: _from, validUntil: _until, ...withoutDates } = draft;
  assert.equal(createContractSchema.parse(withoutDates).validFrom, null);
  assert.equal(
    createContractSchema.safeParse({
      ...draft,
      items: [{ description: 'Servicio', quantity: 1, unitPriceCents: '' }],
    }).success,
    false,
  );
  assert.equal(
    createContractSchema.safeParse({
      ...draft,
      items: [{ description: 'Servicio', quantity: 1, unitPriceCents: 0 }],
    }).success,
    true,
  );
});
