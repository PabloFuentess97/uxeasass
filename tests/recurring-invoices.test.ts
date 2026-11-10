import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addBillingMonth, recurringDecision } from '../src/lib/billing/recurring-schedule';

const service = { status: 'active', monthlyFeeCents: 15000, startedAt: '2026-01-31', nextBillingAt: null };
test('inicializa sin facturar y filtra servicios no elegibles', () => {
  assert.deepEqual(recurringDecision(service, '2026-02-28'), { kind: 'initialize', nextBillingAt: '2026-02-28' });
  assert.deepEqual(recurringDecision({ ...service, startedAt: null }, '2026-11-09'), { kind: 'initialize', nextBillingAt: '2026-12-09' });
  for (const status of ['pending', 'suspended', 'terminated']) {
    assert.equal(recurringDecision({ ...service, status }, '2026-11-09').kind, 'skip');
  }
  assert.equal(recurringDecision({ ...service, monthlyFeeCents: null }, '2026-11-09').kind, 'skip');
  assert.equal(recurringDecision({ ...service, monthlyFeeCents: 0 }, '2026-11-09').kind, 'initialize');
});
test('avanza meses naturales, años y febrero bisiesto', () => {
  assert.equal(addBillingMonth('2026-01-31'), '2026-02-28');
  assert.equal(addBillingMonth('2028-01-31'), '2028-02-29');
  assert.equal(addBillingMonth('2026-12-31'), '2027-01-31');
  assert.equal(addBillingMonth('2026-03-31'), '2026-04-30');
});
test('factura al vencer y el avance evita repetir el período', () => {
  const due = { ...service, nextBillingAt: '2026-11-09' };
  assert.equal(recurringDecision(due, '2026-11-08').kind, 'skip');
  const decision = recurringDecision(due, '2026-11-09');
  assert.equal(decision.kind, 'generate');
  if (decision.kind !== 'generate') return;
  assert.equal(decision.nextBillingAt, '2026-12-09');
  assert.equal(recurringDecision({ ...due, nextBillingAt: decision.nextBillingAt }, '2026-11-09').kind, 'skip');
});
test('la auditoría diaria impide duplicar cuotas atrasadas en reintentos', () => {
  const overdue = { ...service, nextBillingAt: '2026-01-31' };
  const first = recurringDecision(overdue, '2026-11-09');
  assert.equal(first.kind, 'generate');
  if (first.kind !== 'generate') return;
  const advanced = { ...overdue, nextBillingAt: first.nextBillingAt };
  assert.equal(recurringDecision(advanced, '2026-11-09', '2026-11-09').kind, 'skip');
  assert.equal(recurringDecision(advanced, '2026-11-10', '2026-11-09').kind, 'generate');
});
