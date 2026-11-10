import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';

declare global {
  var __contractsTestSession: { user: { id: string; role: string } } | null;
}

test(
  'presupuestos: permisos, concurrencia, conversión atómica, auditoría y PDF',
  { skip: process.env.QUOTES_INTEGRATION !== '1' },
  async () => {
    await import('./fixtures/contracts-hooks.cjs');
    const { db } = await import('../src/lib/db');
    const {
      quotes,
      quoteItems,
      quoteEvents,
      invoices,
      invoiceLines,
      auditLog,
      customers,
      customerUsers,
      users,
    } = await import('../src/lib/db/schema');
    const { eq, inArray } = await import('drizzle-orm');
    const {
      createQuote,
      sendQuote,
      acceptQuote,
      rejectQuote,
      convertQuoteToInvoice,
      getQuote,
      listQuotes,
      getPdfUrl,
      recordQuoteView,
    } = await import('../src/lib/quotes/service');
    const { getS3Client } = await import('../src/lib/storage/s3');
    const { DeleteObjectCommand, GetObjectCommand } = await import('@aws-sdk/client-s3');
    const staffId = randomUUID(),
      clientId = randomUUID(),
      outsiderId = randomUUID(),
      customerId = randomUUID();
    const quoteIds: string[] = [],
      invoiceIds: string[] = [],
      keys: string[] = [];
    const asStaff = () => {
      globalThis.__contractsTestSession = { user: { id: staffId, role: 'staff_agent' } };
    };
    const asClient = () => {
      globalThis.__contractsTestSession = { user: { id: clientId, role: 'client_user' } };
    };
    const s3 = getS3Client();
    try {
      await db.insert(users).values([
        {
          id: staffId,
          name: 'Prueba staff',
          email: `${staffId}@example.invalid`,
          role: 'staff_agent',
        },
        {
          id: clientId,
          name: 'Prueba cliente',
          email: `${clientId}@example.invalid`,
          role: 'client_user',
        },
        {
          id: outsiderId,
          name: 'Otro cliente',
          email: `${outsiderId}@example.invalid`,
          role: 'client_user',
        },
      ]);
      await db.insert(customers).values({
        id: customerId,
        cif: `TEST-${customerId}`,
        legalName: 'Prueba presupuestos',
        emailBilling: `${customerId}@example.invalid`,
        addressLine1: 'Calle 1',
        postalCode: '28001',
        city: 'Madrid',
        province: 'Madrid',
      });
      await db.insert(customerUsers).values({ customerId, userId: clientId });
      const input = {
        customerId,
        title: 'Oferta de prueba',
        notes: 'Notas de prueba',
        validUntil: '2099-12-31',
        items: [
          {
            description: 'Servicio',
            quantity: 1.5,
            unitPriceCents: 12501,
            vatRate: 21,
            irpfRate: 15,
          },
        ],
      };
      asStaff();
      const drafts = await Promise.all([createQuote(input, staffId), createQuote(input, staffId)]);
      quoteIds.push(...drafts.map((q) => q.id));
      const first = drafts[0]!,
        second = drafts[1]!;
      assert.match(first.number, /^PRE-\d{4}-\d{3,}$/);
      assert.equal(new Set(drafts.map((q) => q.number)).size, 2);
      asClient();
      assert.equal((await getQuote(first.id, clientId))?.quote.status, 'draft');
      await assert.rejects(sendQuote(first.id, clientId));
      await assert.rejects(acceptQuote(first.id, clientId, '203.0.113.1'));
      asStaff();
      await assert.rejects(convertQuoteToInvoice(first.id, staffId));
      await sendQuote(first.id, staffId);
      await assert.rejects(sendQuote(first.id, staffId));
      globalThis.__contractsTestSession = { user: { id: outsiderId, role: 'client_user' } };
      assert.equal(await getQuote(first.id, outsiderId), null);
      assert.equal((await listQuotes(outsiderId)).length, 0);
      await assert.rejects(acceptQuote(first.id, outsiderId, '203.0.113.1'));
      await assert.rejects(rejectQuote(first.id, outsiderId, '203.0.113.1'));
      await assert.rejects(getPdfUrl(first.id));
      asClient();
      await recordQuoteView(first.id, clientId, 'unknown');
      await recordQuoteView(first.id, clientId, 'unknown');
      const results = await Promise.allSettled([
        acceptQuote(first.id, clientId, '203.0.113.1'),
        acceptQuote(first.id, clientId, '203.0.113.1'),
      ]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      assert.equal((await getQuote(first.id, clientId))?.quote.acceptedByUserId, clientId);
      await assert.rejects(rejectQuote(first.id, clientId, 'unknown'));
      asStaff();
      const conversions = await Promise.allSettled([
        convertQuoteToInvoice(first.id, staffId),
        convertQuoteToInvoice(first.id, staffId),
      ]);
      for (const result of conversions)
        if (result.status === 'fulfilled') invoiceIds.push(result.value);
      assert.equal(invoiceIds.length, 1);
      const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceIds[0]!));
      assert.equal(invoice?.status, 'draft');
      assert.equal(invoice?.totalCents, 19877);
      const lines = await db
        .select()
        .from(invoiceLines)
        .where(eq(invoiceLines.invoiceId, invoiceIds[0]!));
      assert.equal(Number(lines[0]?.irpfRate), 15);
      assert.equal((await getQuote(first.id))?.quote.invoiceId, invoiceIds[0]);
      const events = await db.select().from(quoteEvents).where(eq(quoteEvents.quoteId, first.id));
      assert.deepEqual(
        events.map((e) => e.action).sort(),
        ['created', 'sent', 'viewed', 'accepted', 'converted'].sort(),
      );
      const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, first.id));
      assert.equal(audit.length, 5);
      await sendQuote(second.id, staffId);
      await db.update(quotes).set({ validUntil: '2000-01-01' }).where(eq(quotes.id, second.id));
      asClient();
      await assert.rejects(acceptQuote(second.id, clientId, 'unknown'));
      await rejectQuote(second.id, clientId, 'unknown');
      assert.equal((await getQuote(second.id, clientId))?.quote.status, 'rejected');
      if (s3) {
        keys.push(`quotes/${first.number}.pdf`);
        const url = new URL(await getPdfUrl(first.id));
        assert.equal(url.searchParams.get('X-Amz-Expires'), '300');
        const object = await s3.client.send(
          new GetObjectCommand({ Bucket: s3.config.bucket, Key: keys[0]! }),
        );
        const bytes = await object.Body?.transformToByteArray();
        assert.equal(Buffer.from(bytes!).subarray(0, 5).toString(), '%PDF-');
        assert.equal((await getQuote(first.id, clientId))?.quote.pdfStorageKey, keys[0]);
      } else await assert.rejects(getPdfUrl(first.id), /MinIO|almacenamiento/i);
      await db.delete(customerUsers).where(eq(customerUsers.customerId, customerId));
      assert.equal(await getQuote(first.id, clientId), null);
    } finally {
      if (s3)
        for (const key of keys)
          await s3.client.send(new DeleteObjectCommand({ Bucket: s3.config.bucket, Key: key }));
      if (quoteIds.length) {
        // Recupera también facturas creadas si fallase una aserción posterior a la conversión.
        const rows = await db.select().from(quotes).where(inArray(quotes.id, quoteIds));
        const linked = rows.flatMap((q) => (q.invoiceId ? [q.invoiceId] : []));
        await db.delete(auditLog).where(inArray(auditLog.entityId, [...quoteIds, ...linked]));
        await db.delete(quotes).where(inArray(quotes.id, quoteIds));
        if (linked.length) await db.delete(invoices).where(inArray(invoices.id, linked));
        assert.equal(
          (await db.select().from(quoteItems).where(inArray(quoteItems.quoteId, quoteIds))).length,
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
