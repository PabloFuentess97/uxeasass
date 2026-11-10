import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProgress,
  milestoneCompletedAt,
  belongsToCustomer,
} from '../src/lib/projects/logic';
import { projectSchema, milestoneSchema } from '../src/lib/projects/validation';
test('progreso: vacío, parcial y completo; el estado del proyecto no interviene', () => {
  assert.equal(calculateProgress([]), 0);
  assert.equal(calculateProgress([{ status: 'pending' }, { status: 'in_progress' }]), 0);
  assert.equal(
    calculateProgress([{ status: 'completed' }, { status: 'pending' }, { status: 'in_progress' }]),
    33,
  );
  assert.equal(calculateProgress([{ status: 'completed' }]), 100);
});
test('completar fija fecha, editar conserva fecha y reabrir la limpia', () => {
  const now = new Date('2026-11-09T12:00:00Z');
  const completedAt = milestoneCompletedAt(
    { status: 'pending', completedAt: null },
    'completed',
    now,
  );
  assert.equal(completedAt, now);
  assert.equal(
    milestoneCompletedAt({ status: 'completed', completedAt }, 'completed', new Date()),
    now,
  );
  assert.equal(milestoneCompletedAt({ status: 'completed', completedAt }, 'in_progress'), null);
  const later = new Date('2026-11-10T12:00:00Z');
  assert.equal(
    milestoneCompletedAt({ status: 'in_progress', completedAt: null }, 'completed', later),
    later,
  );
});
test('pertenencia: rechaza cuentas ajenas y usuarios sin customer; admite múltiples membresías', () => {
  assert.equal(belongsToCustomer('a', []), false);
  assert.equal(belongsToCustomer('a', [{ customerId: 'b' }]), false);
  assert.equal(belongsToCustomer('a', [{ customerId: 'b' }, { customerId: 'a' }]), true);
});
test('validación de fechas, nombres y orden', () => {
  const data = {
    customerId: '14987884-5850-40ae-9559-c4ec35b1198a',
    name: 'Web',
    status: 'planned' as const,
  };
  assert.equal(
    projectSchema.safeParse({ ...data, startDate: '2026-11-10', dueDate: '2026-11-09' }).success,
    false,
  );
  assert.equal(projectSchema.safeParse({ ...data, dueDate: '2026-02-30' }).success, false);
  assert.equal(milestoneSchema.safeParse({ name: ' ', sortOrder: -1 }).success, false);
  assert.equal(projectSchema.parse(data).dueDate, null);
});
