import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('DAM y firma en lote: almacenamiento real, aislamiento, borrado lógico y fallos parciales', async () => {
  await import('./fixtures/contracts-hooks.cjs');
  const { db } = await import('../src/lib/db');
  const { assets, contracts, auditLog, customers, customerUsers, users, documentVersions } =
    await import('../src/lib/db/schema');
  const { eq, inArray } = await import('drizzle-orm');
  const dam = await import('../src/lib/assets/service');
  const signing = await import('../src/lib/contracts/service');
  const { getS3Client } = await import('../src/lib/storage/s3');
  const { DeleteObjectCommand, GetObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = getS3Client();
  assert.ok(s3);
  const staffId = randomUUID(),
    clientId = randomUUID(),
    outsiderId = randomUUID(),
    customerId = randomUUID();
  const assetIds: string[] = [],
    contractIds: string[] = [],
    keys: string[] = [];
  const session = (id: string, role: string) => {
    globalThis.__contractsTestSession = { user: { id, role } };
  };
  try {
    await db.insert(users).values([
      { id: staffId, name: 'Staff DAM', email: `${staffId}@example.invalid`, role: 'staff_admin' },
      {
        id: clientId,
        name: 'Cliente DAM',
        email: `${clientId}@example.invalid`,
        role: 'client_admin',
      },
      {
        id: outsiderId,
        name: 'Otro cliente',
        email: `${outsiderId}@example.invalid`,
        role: 'client_user',
      },
    ]);
    await db
      .insert(customers)
      .values({
        id: customerId,
        cif: `TEST-${customerId}`,
        legalName: 'Prueba DAM',
        emailBilling: `${customerId}@example.invalid`,
        addressLine1: 'Calle 1',
        postalCode: '28001',
        city: 'Madrid',
        province: 'Madrid',
      });
    await db.insert(customerUsers).values({ customerId, userId: clientId });
    session(staffId, 'staff_admin');
    const file = new File(['contenido de prueba'], 'marca.txt', { type: 'text/plain' });
    const asset = await dam.uploadAsset(
      { customerId, name: 'Marca', kind: 'document', file, tags: ['marca'], notes: 'Prueba' },
      staffId,
    );
    assetIds.push(asset.id);
    keys.push(asset.storageKey);
    assert.equal(asset.sizeBytes, file.size);
    assert.equal(asset.mimeType, 'text/plain');
    assert.equal((await dam.listAssets(customerId)).length, 1);
    const stored = await s3.client.send(
      new GetObjectCommand({ Bucket: s3.config.bucket, Key: asset.storageKey }),
    );
    assert.equal(await stored.Body?.transformToString(), 'contenido de prueba');
    await dam.updateAsset(
      asset.id,
      { name: 'Marca editada', kind: 'document', tags: ['nuevo'] },
      staffId,
    );
    session(clientId, 'client_admin');
    assert.equal((await dam.listAssets(customerId))[0]?.asset.name, 'Marca editada');
    assert.equal(
      new URL(await dam.getAssetDownloadUrl(asset.id)).searchParams.get('X-Amz-Expires'),
      '300',
    );
    await assert.rejects(dam.deleteAsset(asset.id, clientId));
    await assert.rejects(dam.uploadAsset({ customerId, name: 'Prohibido', file }, clientId));
    session(outsiderId, 'client_user');
    assert.equal((await dam.listAssets(customerId)).length, 0);
    await assert.rejects(dam.getAssetDownloadUrl(asset.id));
    session(staffId, 'staff_admin');
    await dam.deleteAsset(asset.id, staffId);
    assert.equal((await dam.listAssets(customerId)).length, 0);
    assert.ok((await db.select().from(assets).where(eq(assets.id, asset.id)))[0]?.deletedAt);
    await assert.rejects(dam.getAssetDownloadUrl(asset.id));
    const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, asset.id));
    assert.deepEqual(audit.map((a) => a.action).sort(), [
      'asset.deleted',
      'asset.updated',
      'asset.uploaded',
    ]);
    for (let i = 0; i < 4; i++) {
      const c = await signing.createContract(
        {
          customerId,
          title: `Prueba lote ${i}`,
          terms: 'Condiciones de prueba',
          items: [{ description: 'Servicio', quantity: 1, unitPriceCents: 100 }],
        },
        staffId,
      );
      contractIds.push(c.id);
      keys.push(`contracts/${c.number}.pdf`);
      if (i !== 2) await signing.sendContract(c.id, staffId);
    }
    session(outsiderId, 'client_user');
    const denied = await signing.signContractsBatch(
      [contractIds[0]!],
      outsiderId,
      'Otro Cliente',
      '203.0.113.1',
    );
    assert.equal(denied.signed, 0);
    assert.equal(denied.failed, 1);
    session(clientId, 'client_admin');
    await assert.rejects(signing.signContractsBatch([], clientId, 'Nombre Completo', ''));
    await assert.rejects(signing.signContractsBatch(contractIds, clientId, 'X', ''));
    await db
      .update(contracts)
      .set({ validUntil: '2000-01-01' })
      .where(eq(contracts.id, contractIds[3]!));
    const expired = await signing.signContractsBatch(
      [contractIds[3]!],
      clientId,
      'María Pérez',
      '203.0.113.1',
    );
    assert.equal(expired.failed, 1);
    assert.match(expired.failures[0]!.reason, /finalizado/);
    await db.update(contracts).set({ validUntil: null }).where(eq(contracts.id, contractIds[3]!));
    const all = await signing.signContractsBatch(
      contractIds.slice(0, 2),
      clientId,
      'María Pérez',
      '203.0.113.1',
    );
    assert.deepEqual(all, { signed: 2, failed: 0, failures: [] });
    const mixed = await signing.signContractsBatch(
      [contractIds[0]!, contractIds[2]!, contractIds[3]!],
      clientId,
      'María Pérez',
      '203.0.113.1',
    );
    assert.equal(mixed.signed, 1);
    assert.equal(mixed.failed, 2);
    assert.deepEqual(
      mixed.failures.map((f) => f.id),
      [contractIds[0]!, contractIds[2]!],
    );
    const signed = await signing.getContract(contractIds[1]!, clientId);
    assert.equal(signed?.contract.signedName, 'María Pérez');
    assert.equal(signed?.events.filter((e) => e.event.action === 'signed').length, 1);
    assert.ok(signed?.contract.pdfStorageKey);
    const pdf = await s3.client.send(
      new GetObjectCommand({ Bucket: s3.config.bucket, Key: signed!.contract.pdfStorageKey! }),
    );
    assert.equal(
      Buffer.from(await pdf.Body!.transformToByteArray())
        .subarray(0, 5)
        .toString(),
      '%PDF-',
    );
  } finally {
    for (const key of keys)
      await s3.client.send(new DeleteObjectCommand({ Bucket: s3.config.bucket, Key: key }));
    const ids = [...assetIds, ...contractIds];
    if (ids.length) await db.delete(auditLog).where(inArray(auditLog.entityId, ids));
    if (assetIds.length) await db.delete(assets).where(inArray(assets.id, assetIds));
    if (contractIds.length) {
      await db.delete(documentVersions).where(inArray(documentVersions.entityId, contractIds));
      await db.delete(contracts).where(inArray(contracts.id, contractIds));
    }
    await db.delete(customerUsers).where(eq(customerUsers.customerId, customerId));
    await db.delete(customers).where(eq(customers.id, customerId));
    await db.delete(users).where(inArray(users.id, [staffId, clientId, outsiderId]));
    globalThis.__contractsTestSession = null;
    await globalThis.__pgClient__?.end();
  }
});
