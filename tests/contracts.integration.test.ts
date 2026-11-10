import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

declare global {
  var __contractsTestSession: { user: { id: string; role: string } } | null;
}

test(
  'ciclo real: permisos, estados, auditoría, PDF y recuperación de fallo de almacenamiento',
  { skip: process.env.CONTRACTS_INTEGRATION !== '1' },
  async () => {
    await import('./fixtures/contracts-hooks.cjs');
    const { db } = await import('../src/lib/db');
    const { contracts, contractItems, contractEvents, auditLog, customers, customerUsers, users } =
      await import('../src/lib/db/schema');
    const { eq, inArray } = await import('drizzle-orm');
    const {
      createContract,
      sendContract,
      signContract,
      getContract,
      listContracts,
      getPdfUrl,
      recordContractView,
      declineContract,
    } = await import('../src/lib/contracts/service');
    const { getS3Client } = await import('../src/lib/storage/s3');
    const { DeleteObjectCommand, GetObjectCommand } = await import('@aws-sdk/client-s3');
    const s3 = getS3Client();
    assert.ok(s3, 'Configura MinIO para ejecutar la integración.');
    const staffId = randomUUID(),
      clientId = randomUUID(),
      outsiderId = randomUUID(),
      customerId = randomUUID();
    const createdIds: string[] = [];
    const keys: string[] = [];
    const asStaff = () => {
      globalThis.__contractsTestSession = { user: { id: staffId, role: 'staff_admin' } };
    };
    const asClient = () => {
      globalThis.__contractsTestSession = { user: { id: clientId, role: 'client_admin' } };
    };
    try {
      await db.insert(users).values([
        {
          id: staffId,
          name: 'Staff contratos prueba',
          email: `${staffId}@example.invalid`,
          role: 'staff_admin',
        },
        {
          id: clientId,
          name: 'Cliente contratos prueba',
          email: `${clientId}@example.invalid`,
          role: 'client_admin',
        },
        {
          id: outsiderId,
          name: 'Otro cliente prueba',
          email: `${outsiderId}@example.invalid`,
          role: 'client_user',
        },
      ]);
      await db.insert(customers).values({
        id: customerId,
        cif: `TEST-${customerId}`,
        legalName: 'Cliente de prueba contratos',
        emailBilling: `${customerId}@example.invalid`,
        addressLine1: 'Calle de prueba 1',
        postalCode: '28001',
        city: 'Madrid',
        province: 'Madrid',
      });
      await db.insert(customerUsers).values({ customerId, userId: clientId });
      asStaff();
      const input = {
        customerId,
        title: 'Contrato de prueba',
        terms: 'Condiciones de prueba.\nServicio de mantenimiento.',
        items: [{ description: 'Servicio', quantity: 1.5, unitPriceCents: 12500 }],
      };
      const first = await createContract(input, staffId);
      createdIds.push(first.id);
      const second = await createContract(input, staffId);
      createdIds.push(second.id);
      assert.match(first.number, /^CON-\d{4}-\d{3,}$/);
      assert.equal(
        Number(second.number.split('-').at(-1)),
        Number(first.number.split('-').at(-1)) + 1,
      );
      asClient();
      assert.equal(await getContract(first.id, clientId), null, 'El borrador es privado.');
      await assert.rejects(sendContract(first.id, clientId));
      asStaff();
      await sendContract(first.id, staffId);
      await assert.rejects(sendContract(first.id, staffId));
      globalThis.__contractsTestSession = { user: { id: outsiderId, role: 'client_user' } };
      assert.equal(await getContract(first.id, outsiderId), null);
      assert.equal((await listContracts(outsiderId)).length, 0);
      await assert.rejects(signContract(first.id, outsiderId, 'Otro cliente', '203.0.113.10'));
      await assert.rejects(getPdfUrl(first.id));
      asClient();
      await recordContractView(first.id, clientId, '203.0.113.10');
      await recordContractView(first.id, clientId, '203.0.113.10');
      // Simula una caída después de generar el PDF; el contrato debe seguir pendiente.
      const originalSend = s3.client.send;
      s3.client.send = (() => {
        throw new Error('Fallo simulado de almacenamiento');
      }) as typeof s3.client.send;
      try {
        await assert.rejects(signContract(first.id, clientId, 'María Pérez', '203.0.113.10'));
      } finally {
        s3.client.send = originalSend;
      }
      const pending = await getContract(first.id, clientId);
      assert.equal(pending?.contract.status, 'sent');
      assert.equal(pending?.contract.signedAt, null);
      const key = `contracts/${first.number}.pdf`;
      keys.push(key);
      const signatures = await Promise.allSettled([
        signContract(first.id, clientId, 'María Pérez', '203.0.113.10'),
        signContract(first.id, clientId, 'María Pérez', '203.0.113.10'),
      ]);
      assert.equal(signatures.filter((result) => result.status === 'fulfilled').length, 1);
      const signed = await getContract(first.id, clientId);
      assert.equal(signed?.contract.status, 'signed');
      assert.equal(signed?.contract.signedName, 'María Pérez');
      assert.equal(signed?.contract.signedIp, '203.0.113.10');
      assert.equal(signed?.contract.signedByUserId, clientId);
      assert.equal(signed?.events.filter(({ event }) => event.action === 'signed').length, 1);
      assert.equal(signed?.events.filter(({ event }) => event.action === 'viewed').length, 1);
      assert.equal(signed?.contract.pdfStorageKey, key);
      const object = await s3.client.send(
        new GetObjectCommand({ Bucket: s3.config.bucket, Key: key }),
      );
      const bytes = await object.Body?.transformToByteArray();
      assert.ok(bytes && Buffer.from(bytes).subarray(0, 5).toString() === '%PDF-');
      const url = new URL(await getPdfUrl(first.id));
      assert.equal(url.searchParams.get('X-Amz-Expires'), '300');
      await assert.rejects(signContract(first.id, clientId, 'María Pérez', '203.0.113.10'));
      const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, first.id));
      assert.deepEqual(
        audit.map((row) => row.action).sort(),
        ['contract.created', 'contract.sent', 'contract.signed', 'contract.viewed'].sort(),
      );
      globalThis.__contractsTestSession = { user: { id: outsiderId, role: 'client_user' } };
      await assert.rejects(getPdfUrl(first.id));
      asClient();
      await db.delete(customerUsers).where(eq(customerUsers.customerId, customerId));
      assert.equal(await getContract(first.id, clientId), null);
      await assert.rejects(getPdfUrl(first.id));
      await db.insert(customerUsers).values({ customerId, userId: clientId });
      asStaff();
      await sendContract(second.id, staffId);
      asClient();
      await declineContract(second.id, clientId, 'unknown');
      assert.equal((await getContract(second.id, clientId))?.contract.status, 'declined');
      await assert.rejects(signContract(second.id, clientId, 'María Pérez', '203.0.113.10'));
    } finally {
      for (const key of keys)
        await s3.client.send(new DeleteObjectCommand({ Bucket: s3.config.bucket, Key: key }));
      if (createdIds.length) {
        await db.delete(auditLog).where(inArray(auditLog.entityId, createdIds));
        await db.delete(contracts).where(inArray(contracts.id, createdIds));
        assert.equal(
          (
            await db
              .select()
              .from(contractItems)
              .where(inArray(contractItems.contractId, createdIds))
          ).length,
          0,
        );
        assert.equal(
          (
            await db
              .select()
              .from(contractEvents)
              .where(inArray(contractEvents.contractId, createdIds))
          ).length,
          0,
        );
      }
      await db.delete(customerUsers).where(eq(customerUsers.customerId, customerId));
      await db.delete(customers).where(eq(customers.id, customerId));
      await db.delete(users).where(inArray(users.id, [staffId, clientId, outsiderId]));
      globalThis.__contractsTestSession = null;
      await globalThis.__pgClient__?.end();
    }
  },
);
