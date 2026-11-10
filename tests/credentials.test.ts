import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { config } from 'dotenv';

config({ path: '.env', quiet: true });

test('Cifrado autenticado: ida y vuelta, IV aleatorio y fallo cerrado', async () => {
  await import('./fixtures/contracts-hooks.cjs');
  const { encryptSecret, decryptSecret } = await import('../src/lib/credentials/crypto');
  const previous = process.env.APP_ENCRYPTION_KEY;
  try {
    process.env.APP_ENCRYPTION_KEY = 'ab'.repeat(32);
    const first = encryptSecret('Secreto de prueba 🔐');
    assert.equal(decryptSecret(first), 'Secreto de prueba 🔐');
    const second = encryptSecret('Secreto de prueba 🔐');
    assert.notEqual(first, second);
    assert.notDeepEqual(
      Buffer.from(first, 'base64').subarray(0, 12),
      Buffer.from(second, 'base64').subarray(0, 12),
    );
    const corrupt = Buffer.from(first, 'base64');
    corrupt[15] = corrupt[15]! ^ 1;
    assert.throws(() => decryptSecret(corrupt.toString('base64')));
    process.env.APP_ENCRYPTION_KEY = 'cd'.repeat(32);
    assert.throws(() => decryptSecret(first));
    for (const invalid of ['', 'x'.repeat(64), 'ab'.repeat(16)]) {
      process.env.APP_ENCRYPTION_KEY = invalid;
      assert.throws(() => encryptSecret('prueba'));
      assert.throws(() => decryptSecret(first));
    }
    delete process.env.APP_ENCRYPTION_KEY;
    assert.throws(() => encryptSecret('prueba'));
  } finally {
    if (previous === undefined) delete process.env.APP_ENCRYPTION_KEY;
    else process.env.APP_ENCRYPTION_KEY = previous;
  }
});

test('Permisos, metadatos, recifrado, borrado y auditoría de revelaciones', async () => {
  await import('./fixtures/contracts-hooks.cjs');
  const { db } = await import('../src/lib/db');
  const { users, customers, customerUsers, credentials, auditLog } =
    await import('../src/lib/db/schema');
  const { eq, inArray, and } = await import('drizzle-orm');
  const {
    createCredential,
    updateCredential,
    deleteCredential,
    listCredentials,
    revealCredential,
  } = await import('../src/lib/credentials/service');
  const staff = randomUUID(),
    client = randomUUID(),
    outsider = randomUUID();
  const customer = randomUUID(),
    otherCustomer = randomUUID();
  const ids: string[] = [];
  const key = process.env.APP_ENCRYPTION_KEY;
  process.env.APP_ENCRYPTION_KEY = 'ab'.repeat(32);
  const session = (id: string, role: string) => {
    globalThis.__contractsTestSession = { user: { id, role } };
  };
  try {
    await db.insert(users).values([
      { id: staff, email: `${staff}@example.invalid`, name: 'Test', role: 'staff_agent' },
      { id: client, email: `${client}@example.invalid`, name: 'Test', role: 'client_user' },
      { id: outsider, email: `${outsider}@example.invalid`, name: 'Test', role: 'client_admin' },
    ]);
    await db
      .insert(customers)
      .values(
        [customer, otherCustomer].map((id) => ({
          id,
          cif: id,
          legalName: 'Test credenciales',
          emailBilling: `${id}@example.invalid`,
          addressLine1: 'Prueba',
          postalCode: '28001',
          city: 'Madrid',
          province: 'Madrid',
        })),
      );
    await db.insert(customerUsers).values([
      { userId: client, customerId: customer },
      { userId: outsider, customerId: otherCustomer },
    ]);
    session(staff, 'staff_agent');
    for (const [customerId, visibleToClient] of [
      [customer, true],
      [customer, false],
      [otherCustomer, true],
    ] as const) {
      ids.push(
        (
          await createCredential(
            { customerId, visibleToClient, name: 'Prueba', secret: 'valor secreto' },
            staff,
          )
        ).id,
      );
    }
    const rows = await listCredentials();
    for (const row of rows) {
      assert.equal('secret' in row, false);
      assert.equal('secretEncrypted' in row, false);
    }
    const stored = await db.select().from(credentials).where(eq(credentials.id, ids[0]!));
    assert.notEqual(stored[0]!.secretEncrypted, 'valor secreto');
    await updateCredential(ids[0]!, { name: 'Actualizada' }, staff);
    assert.equal(
      (await db.select().from(credentials).where(eq(credentials.id, ids[0]!)))[0]!.secretEncrypted,
      stored[0]!.secretEncrypted,
    );
    session(client, 'client_user');
    assert.deepEqual(
      (await listCredentials()).map((r) => r.id),
      [ids[0]!],
    );
    assert.equal((await listCredentials(otherCustomer)).length, 0);
    await assert.rejects(revealCredential(ids[1]!, client));
    await assert.rejects(revealCredential(ids[2]!, client));
    await assert.rejects(revealCredential(ids[0]!, staff));
    await assert.rejects(
      createCredential({ customerId: customer, name: 'No', secret: 'no' }, client),
    );
    await assert.rejects(updateCredential(ids[0]!, { name: 'No' }, client));
    await assert.rejects(deleteCredential(ids[0]!, client));
    assert.equal(await revealCredential(ids[0]!, client), 'valor secreto');
    const audits = await db.select().from(auditLog).where(andReveal());
    assert.equal(audits.length, 1);
    assert.equal(audits[0]!.actorUserId, client);
    assert.deepEqual(audits[0]!.diff, { credentialId: ids[0]! });
    session(outsider, 'client_admin');
    await assert.rejects(revealCredential(ids[0]!, outsider));
    session(staff, 'staff_agent');
    await updateCredential(ids[0]!, { secret: 'nuevo valor' }, staff);
    assert.equal(await revealCredential(ids[0]!, staff), 'nuevo valor');
    assert.equal(await revealCredential(ids[1]!, staff), 'valor secreto');
    await deleteCredential(ids[0]!, staff);
    await assert.rejects(revealCredential(ids[0]!, staff));
    assert.ok(!(await listCredentials()).some((r) => r.id === ids[0]!));
    function andReveal() {
      return and(eq(auditLog.action, 'credential.revealed'), inArray(auditLog.entityId, ids));
    }
  } finally {
    if (ids.length) {
      await db.delete(auditLog).where(inArray(auditLog.entityId, ids));
      await db.delete(credentials).where(inArray(credentials.id, ids));
    }
    await db.delete(customerUsers).where(inArray(customerUsers.userId, [client, outsider]));
    await db.delete(customers).where(inArray(customers.id, [customer, otherCustomer]));
    await db.delete(users).where(inArray(users.id, [staff, client, outsider]));
    globalThis.__contractsTestSession = null;
    if (key === undefined) delete process.env.APP_ENCRYPTION_KEY;
    else process.env.APP_ENCRYPTION_KEY = key;
    await globalThis.__pgClient__?.end();
  }
});
