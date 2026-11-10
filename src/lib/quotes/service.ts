import { notifyDocument } from '@/lib/email/billing';
import 'server-only';
import { recordVersion, snapshotQuote } from '@/lib/documents/versions';
import { updateQuoteSchema, type UpdateQuoteInput } from './validation';
import { quoteTotals } from './totals';
import { isIP } from 'node:net';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createSelfBuiltProvider } from '@/lib/billing/self-built';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  auditLog,
  documentVersions,
  invoices,
  quotes,
  quoteItems,
  quoteEvents,
  customers,
  customerUsers,
  services,
  users,
} from '@/lib/db/schema';
import { getPresignedGetUrl, StorageNotConfiguredError } from '@/lib/storage/presigned';
import { getSettings } from '@/lib/db/queries/settings';
import { renderAndStoreQuotePdf } from './quote-pdf';
import { createQuoteSchema, type CreateQuoteInput } from './validation';

export class QuoteError extends Error {}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function validId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new QuoteError('Presupuesto no encontrado.');
}
export function normalizeQuoteIp(ip: string): string | null {
  return isIP(ip) ? ip : null;
}
async function requireActor(actorUserId: string, role: 'staff_' | 'client_') {
  const session = await auth();
  if (!session?.user || session.user.id !== actorUserId || !session.user.role.startsWith(role)) {
    throw new QuoteError('No tienes permiso para realizar esta acción.');
  }
}
async function recordEvent(
  tx: Tx,
  id: string,
  actorUserId: string,
  action: string,
  ip: string | null = null,
  meta: Record<string, unknown> = {},
) {
  await tx.insert(quoteEvents).values({ quoteId: id, actorUserId, action, ip, meta });
  await tx.insert(auditLog).values({
    actorUserId,
    action: `quote.${action}`,
    entityType: 'quote',
    entityId: id,
    ip,
    diff: meta,
  });
}
async function requireMembership(tx: Tx, customerId: string, userId: string) {
  const [member] = await tx
    .select({ id: customerUsers.userId })
    .from(customerUsers)
    .innerJoin(customers, eq(customers.id, customerUsers.customerId))
    .where(
      and(
        eq(customerUsers.customerId, customerId),
        eq(customerUsers.userId, userId),
        isNull(customers.deletedAt),
      ),
    )
    .limit(1);
  if (!member) throw new QuoteError('Presupuesto no encontrado.');
}

export async function createQuote(input: CreateQuoteInput, actorUserId: string) {
  await requireActor(actorUserId, 'staff_');
  const parsed = createQuoteSchema.safeParse(input);
  if (!parsed.success) throw new QuoteError('Revisa los datos del presupuesto.');
  const data = parsed.data;
  return db.transaction(async (tx) => {
    const [customer] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)))
      .limit(1);
    if (!customer) throw new QuoteError('Cliente no encontrado.');
    for (const item of data.items) {
      if (!item.serviceId) continue;
      const [service] = await tx
        .select({ id: services.id })
        .from(services)
        .where(and(eq(services.id, item.serviceId), eq(services.customerId, data.customerId)))
        .limit(1);
      if (!service) throw new QuoteError('El servicio no pertenece al cliente.');
    }
    const year = new Date().getUTCFullYear();
    // El bloqueo transaccional serializa la asignación incluso con varias instancias.
    await tx.execute(sql`select pg_advisory_xact_lock(73422, ${year})`);
    const prefix = `PRE-${year}-`;
    const [counter] = await tx
      .select({
        next: sql<number>`coalesce(max(substring(${quotes.number} from '[0-9]+$')::integer), 0) + 1`,
      })
      .from(quotes)
      .where(sql`${quotes.number} like ${prefix + '%'}`);
    const number = prefix + String(counter?.next ?? 1).padStart(3, '0');
    const [created] = await tx
      .insert(quotes)
      .values({
        customerId: data.customerId,
        number,
        title: data.title,
        notes: data.notes,
        validUntil: data.validUntil,
      })
      .returning();
    if (!created) throw new Error('No se pudo insertar el presupuesto.');
    await tx.insert(quoteItems).values(
      data.items.map((item, index) => ({
        quoteId: created.id,
        description: item.description,
        quantity: String(item.quantity),
        unitPriceCents: item.unitPriceCents,
        serviceId: item.serviceId,
        vatRate: String(item.vatRate),
        irpfRate: String(item.irpfRate),
        sortOrder: index,
      })),
    );
    await recordVersion('quote', created.id, actorUserId, tx);
    await recordEvent(tx, created.id, actorUserId, 'created', null, { number });
    return created;
  });
}

export async function sendQuote(id: string, actorUserId: string) {
  validId(id);
  await requireActor(actorUserId, 'staff_');
  const document = await db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!quote) throw new QuoteError('Presupuesto no encontrado.');
    if (quote.status !== 'draft')
      throw new QuoteError('Solo puedes enviar presupuestos en borrador.');
    if (quote.validUntil && quote.validUntil < new Date().toISOString().slice(0, 10))
      throw new QuoteError('La fecha final del presupuesto ya ha pasado.');
    await tx
      .update(quotes)
      .set({ status: 'sent', sentAt: new Date(), updatedAt: new Date() })
      .where(eq(quotes.id, id));
    await recordEvent(tx, id, actorUserId, 'sent');
    return quote;
  });
  await notifyDocument(document.customerId, document.number, 'quote');
}

export async function acceptQuote(id: string, userId: string, ip: string) {
  validId(id);
  await requireActor(userId, 'client_');
  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!quote) throw new QuoteError('Presupuesto no encontrado.');
    await requireMembership(tx, quote.customerId, userId);
    if (quote.status !== 'sent')
      throw new QuoteError('Este presupuesto ya no está pendiente de respuesta.');
    if (quote.validUntil && quote.validUntil < new Date().toISOString().slice(0, 10))
      throw new QuoteError('El plazo de validez del presupuesto ha finalizado.');
    const acceptedAt = new Date();
    await tx
      .update(quotes)
      .set({ status: 'accepted', acceptedAt, acceptedByUserId: userId, updatedAt: acceptedAt })
      .where(eq(quotes.id, id));
    await recordEvent(tx, id, userId, 'accepted', normalizeQuoteIp(ip), {
      acceptedAt: acceptedAt.toISOString(),
    });
  });
}

export async function rejectQuote(id: string, userId: string, ip: string) {
  validId(id);
  await requireActor(userId, 'client_');
  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!quote) throw new QuoteError('Presupuesto no encontrado.');
    await requireMembership(tx, quote.customerId, userId);
    if (quote.status !== 'sent')
      throw new QuoteError('Este presupuesto ya no está pendiente de respuesta.');
    await tx
      .update(quotes)
      .set({ status: 'rejected', updatedAt: new Date() })
      .where(eq(quotes.id, id));
    await recordEvent(tx, id, userId, 'rejected', normalizeQuoteIp(ip));
  });
}

async function accessFilter(userId?: string) {
  const session = await auth();
  if (!session?.user) throw new QuoteError('Inicia sesión para consultar los presupuestos.');
  if (userId) {
    if (session.user.id !== userId || !session.user.role.startsWith('client_'))
      throw new QuoteError('No tienes acceso a estos presupuestos.');
    return and(
      isNull(quotes.deletedAt),
      inArray(quotes.status, ['draft', 'sent', 'accepted', 'rejected', 'expired']),
      inArray(
        quotes.customerId,
        db
          .select({ id: customerUsers.customerId })
          .from(customerUsers)
          .innerJoin(customers, eq(customers.id, customerUsers.customerId))
          .where(and(eq(customerUsers.userId, userId), isNull(customers.deletedAt))),
      ),
    );
  }
  if (!session.user.role.startsWith('staff_'))
    throw new QuoteError('Esta acción requiere rol staff.');
  return isNull(quotes.deletedAt);
}

export async function listQuotes(userId?: string) {
  const filter = await accessFilter(userId);
  const rows = await db
    .select({ quote: quotes, customerName: customers.legalName })
    .from(quotes)
    .innerJoin(customers, eq(customers.id, quotes.customerId))
    .where(filter)
    .orderBy(desc(quotes.createdAt));
  if (!rows.length) return [];
  const items = await db
    .select()
    .from(quoteItems)
    .where(
      inArray(
        quoteItems.quoteId,
        rows.map((row) => row.quote.id),
      ),
    );
  return rows.map((row) => ({
    ...row,
    quote: {
      ...row.quote,
      totalCents: quoteTotals(items.filter((item) => item.quoteId === row.quote.id)).totalCents,
    },
  }));
}

export async function getQuote(id: string, userId?: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const filter = await accessFilter(userId);
  const [row] = await db
    .select({ quote: quotes, customer: customers, invoiceStatus: invoices.status })
    .from(quotes)
    .innerJoin(customers, eq(customers.id, quotes.customerId))
    .leftJoin(invoices, eq(invoices.id, quotes.invoiceId))
    .where(and(eq(quotes.id, id), filter))
    .limit(1);
  if (!row) return null;
  const [items, events] = await Promise.all([
    db
      .select()
      .from(quoteItems)
      .where(eq(quoteItems.quoteId, id))
      .orderBy(asc(quoteItems.sortOrder)),
    db
      .select({ event: quoteEvents, actorName: users.name })
      .from(quoteEvents)
      .leftJoin(users, eq(users.id, quoteEvents.actorUserId))
      .where(eq(quoteEvents.quoteId, id))
      .orderBy(asc(quoteEvents.createdAt)),
  ]);
  return { ...row, items, events };
}

export async function recordQuoteView(id: string, userId: string, ip: string) {
  await requireActor(userId, 'client_');
  validId(id);
  await db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!quote) throw new QuoteError('Presupuesto no encontrado.');
    await requireMembership(tx, quote.customerId, userId);
    const [existing] = await tx
      .select({ id: quoteEvents.id })
      .from(quoteEvents)
      .where(
        and(
          eq(quoteEvents.quoteId, id),
          eq(quoteEvents.actorUserId, userId),
          eq(quoteEvents.action, 'viewed'),
        ),
      )
      .limit(1);
    if (!existing) await recordEvent(tx, id, userId, 'viewed', normalizeQuoteIp(ip));
  });
}

export async function getPdfUrl(id: string) {
  const session = await auth();
  if (!session?.user) throw new QuoteError('Inicia sesión para descargar el presupuesto.');
  const isStaff = session.user.role.startsWith('staff_');
  const row = await getQuote(id, isStaff ? undefined : session.user.id);
  if (!row) throw new QuoteError('Presupuesto no encontrado.');

  let storageKey = row.quote.pdfStorageKey;
  if (!storageKey) {
    // La oferta no cambia al aceptarla: el PDF conserva sus líneas y condiciones.
    storageKey = await renderAndStoreQuotePdf({
      quote: row.quote,
      customer: row.customer,
      items: row.items,
      settings: await getSettings(),
    });
    await db
      .update(quotes)
      .set({ pdfStorageKey: storageKey, updatedAt: new Date() })
      .where(eq(quotes.id, id));
  }

  return getPresignedGetUrl(storageKey, {
    expiresIn: 300,
    filename: `${row.quote.number}.pdf`,
    contentType: 'application/pdf',
  });
}

export function mapQuoteError(error: unknown): { status: 'error'; message: string } {
  if (error instanceof QuoteError || error instanceof StorageNotConfiguredError)
    return { status: 'error', message: error.message };
  console.error('[quotes] Error:', error);
  return {
    status: 'error',
    message:
      'No se ha podido completar la operación. Inténtalo de nuevo; si persiste, contacta con Wyweb.',
  };
}

export async function convertQuoteToInvoice(id: string, actorUserId: string) {
  validId(id);
  await requireActor(actorUserId, 'staff_');
  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!quote) throw new QuoteError('Presupuesto no encontrado.');
    if (quote.status !== 'accepted' || quote.invoiceId)
      throw new QuoteError('Solo puedes convertir presupuestos aceptados sin factura.');
    const items = await tx
      .select()
      .from(quoteItems)
      .where(eq(quoteItems.quoteId, id))
      .orderBy(asc(quoteItems.sortOrder));
    const invoice = await createSelfBuiltProvider(tx).createDraft(
      {
        customerId: quote.customerId,
        notes: quote.notes ?? undefined,
        lines: items.map((item) => ({
          ...item,
          quantity: Number(item.quantity),
          vatRate: Number(item.vatRate),
          irpfRate: Number(item.irpfRate),
        })),
      },
      actorUserId,
    );
    await tx
      .update(quotes)
      .set({ invoiceId: invoice.id, updatedAt: new Date() })
      .where(eq(quotes.id, id));
    await recordEvent(tx, id, actorUserId, 'converted', null, { invoiceId: invoice.id });
    return invoice.id;
  });
}

export async function updateQuote(id: string, input: UpdateQuoteInput, actorUserId: string) {
  validId(id);
  await requireActor(actorUserId, 'staff_');
  const parsed = updateQuoteSchema.safeParse(input);
  if (!parsed.success) throw new QuoteError('Revisa los datos del presupuesto.');
  const data = parsed.data;
  return db.transaction(async (tx) => {
    const [document] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .for('update');
    if (!document) throw new QuoteError('Presupuesto no encontrado.');
    if (document.status !== 'draft')
      throw new QuoteError('Solo puedes editar presupuestos en borrador.');
    for (const item of data.items) {
      if (!item.serviceId) continue;
      const [service] = await tx
        .select({ id: services.id })
        .from(services)
        .where(and(eq(services.id, item.serviceId), eq(services.customerId, document.customerId)))
        .limit(1);
      if (!service) throw new QuoteError('El servicio no pertenece al cliente.');
    }
    const before = await snapshotQuote(id, tx);
    // Los documentos anteriores a esta funcionalidad conservan su estado original.
    const [existing] = await tx
      .select({ id: documentVersions.id })
      .from(documentVersions)
      .where(and(eq(documentVersions.entityType, 'quote'), eq(documentVersions.entityId, id)))
      .limit(1);
    if (!existing) await recordVersion('quote', id, actorUserId, tx);
    await tx
      .update(quotes)
      .set({
        title: data.title,
        notes: data.notes,
        validUntil: data.validUntil,
        pdfStorageKey: null,
        updatedAt: new Date(),
      })
      .where(eq(quotes.id, id));
    await tx.delete(quoteItems).where(eq(quoteItems.quoteId, id));
    await tx.insert(quoteItems).values(
      data.items.map((item, sortOrder) => ({
        quoteId: id,
        description: item.description,
        quantity: String(item.quantity),
        unitPriceCents: item.unitPriceCents,
        serviceId: item.serviceId,
        sortOrder,
        vatRate: String(item.vatRate),
        irpfRate: String(item.irpfRate),
      })),
    );
    const version = await recordVersion('quote', id, actorUserId, tx);
    await recordEvent(tx, id, actorUserId, 'updated', null, {
      before,
      after: version.snapshot,
      versionNumber: version.versionNumber,
    });
    return version;
  });
}
