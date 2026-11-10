import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

test('versionado: creación, ediciones, snapshot, bloqueo y rollback para ambos documentos', async () => {
  await import('./fixtures/versions-hooks.cjs');
  const { rows, failures } = await import('./fixtures/versions-db');
  const { createContract, updateContract, sendContract } =
    await import('../src/lib/contracts/service');
  const { createQuote, updateQuote, sendQuote } = await import('../src/lib/quotes/service');
  const { getVersion } = await import('../src/lib/documents/versions');
  const staffId = randomUUID();
  const customerId = randomUUID();
  globalThis.__contractsTestSession = { user: { id: staffId, role: 'staff_admin' } };
  rows.set('customers', [{ id: customerId, deletedAt: null }]);
  const input = {
    customerId,
    title: 'Original',
    terms: 'Condiciones',
    notes: 'Notas',
    validFrom: '2026-01-01',
    validUntil: '2027-12-31',
    items: [
      { description: 'Servicio', quantity: 1.5, unitPriceCents: 1000, vatRate: 10, irpfRate: 7 },
    ],
  };
  for (const kind of ['contract', 'quote'] as const) {
    const document =
      kind === 'contract'
        ? await createContract(input, staffId)
        : await createQuote(input, staffId);
    const first = await getVersion(kind, document.id, 1);
    assert.equal(first?.title, 'Original');
    assert.equal(first?.validFrom, kind === 'contract' ? '2026-01-01' : null);
    assert.equal(first?.validUntil, '2027-12-31');
    assert.equal(
      kind === 'contract' ? first?.terms : first?.notes,
      kind === 'contract' ? 'Condiciones' : 'Notas',
    );
    assert.deepEqual(first?.items[0], {
      description: 'Servicio',
      quantity: 1.5,
      unitPriceCents: 1000,
      vatRate: kind === 'quote' ? 10 : null,
      irpfRate: kind === 'quote' ? 7 : null,
      serviceId: null,
    });
    const update = (title: string) =>
      kind === 'contract'
        ? updateContract(document.id, { ...input, title }, staffId)
        : updateQuote(document.id, { ...input, title }, staffId);
    const beforeFailure = structuredClone(rows);
    failures.versionInsert = true;
    await assert.rejects(update('No debe persistir'), /simulado/);
    failures.versionInsert = false;
    assert.deepEqual(rows, beforeFailure);
    await update('Editado');
    await update('Tercera versión');
    assert.equal((await getVersion(kind, document.id, 2))?.title, 'Editado');
    assert.equal((await getVersion(kind, document.id, 3))?.title, 'Tercera versión');
    assert.deepEqual(await getVersion(kind, document.id, 1), first);
    assert.equal(rows.get(kind === 'contract' ? 'contract_items' : 'quote_items')?.length, 1);
    if (kind === 'contract') await sendContract(document.id, staffId);
    else await sendQuote(document.id, staffId);
    await assert.rejects(update('Bloqueado'), /borrador/);
    assert.equal(await getVersion(kind, document.id, 4), null);
    assert.ok(rows.get('audit_log')?.some((row) => row.action === `${kind}.updated`));
  }
  globalThis.__contractsTestSession = null;
  await assert.rejects(getVersion('contract', randomUUID(), 1), /staff/);
});
