import 'server-only';
import { and, asc, desc, eq, gte, isNull, lte, lt } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { auditLog, suppliers, purchaseInvoices, subscriptions } from '@/lib/db/schema';
import {
  validationMessage,
  supplierSchema,
  purchaseSchema,
  subscriptionSchema,
  monthSchema,
  categories,
  type Kind,
} from './validation';
import { purchaseTotal, summarizeMonth, renewalWindow } from './calculations';
export class PurchaseError extends Error {}
export async function requireStaff() {
  const session = await auth();
  if (!session?.user || !['staff_admin', 'staff_agent'].includes(session.user.role))
    throw new PurchaseError('No tienes permiso para acceder a Compras.');
  return session.user;
}
export type Filters = { supplierId?: string; category?: string; status?: string; month?: string };
export async function listSuppliers() {
  await requireStaff();
  return db
    .select()
    .from(suppliers)
    .where(isNull(suppliers.deletedAt))
    .orderBy(asc(suppliers.name));
}
export async function listPurchaseInvoices(filters: Filters = {}) {
  await requireStaff();
  const f = z
    .object({
      supplierId: z.uuid().optional(),
      category: z.enum(categories).optional(),
      status: z.enum(['pending', 'paid']).optional(),
      month: monthSchema.optional(),
    })
    .parse(filters);
  const conditions = [isNull(purchaseInvoices.deletedAt)];
  if (f.supplierId) conditions.push(eq(purchaseInvoices.supplierId, f.supplierId));
  if (f.category) conditions.push(eq(purchaseInvoices.category, f.category));
  if (f.status) conditions.push(eq(purchaseInvoices.status, f.status));
  if (f.month) {
    const next = new Date(`${f.month}-01T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    conditions.push(
      gte(purchaseInvoices.issueDate, `${f.month}-01`),
      lt(purchaseInvoices.issueDate, next.toISOString().slice(0, 10)),
    );
  }
  return db
    .select({ invoice: purchaseInvoices, supplierName: suppliers.name })
    .from(purchaseInvoices)
    .innerJoin(suppliers, eq(suppliers.id, purchaseInvoices.supplierId))
    .where(and(...conditions))
    .orderBy(desc(purchaseInvoices.issueDate));
}
export async function listSubscriptions(filters: Filters = {}) {
  await requireStaff();
  const f = z
    .object({
      supplierId: z.uuid().optional(),
      category: z.enum(categories).optional(),
      status: z.enum(['active', 'paused', 'cancelled']).optional(),
      month: monthSchema.optional(),
    })
    .parse(filters);
  const conditions = [isNull(subscriptions.deletedAt)];
  if (f.supplierId) conditions.push(eq(subscriptions.supplierId, f.supplierId));
  if (f.category) conditions.push(eq(subscriptions.category, f.category));
  if (f.status) conditions.push(eq(subscriptions.status, f.status));
  if (f.month) {
    const next = new Date(`${f.month}-01T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    conditions.push(
      gte(subscriptions.nextBillingAt, `${f.month}-01`),
      lt(subscriptions.nextBillingAt, next.toISOString().slice(0, 10)),
    );
  }
  return db
    .select({ subscription: subscriptions, supplierName: suppliers.name })
    .from(subscriptions)
    .innerJoin(suppliers, eq(suppliers.id, subscriptions.supplierId))
    .where(and(...conditions))
    .orderBy(asc(subscriptions.nextBillingAt));
}
export async function expenseSummary(month: string) {
  return summarizeMonth(
    (await listPurchaseInvoices({ month })).map((r) => r.invoice),
    month,
  );
}
export async function upcomingRenewals(days: number) {
  await requireStaff();
  const { start, end } = renewalWindow(days);
  return db
    .select({ subscription: subscriptions, supplierName: suppliers.name })
    .from(subscriptions)
    .innerJoin(suppliers, eq(suppliers.id, subscriptions.supplierId))
    .where(
      and(
        isNull(subscriptions.deletedAt),
        eq(subscriptions.status, 'active'),
        gte(subscriptions.nextBillingAt, start),
        lte(subscriptions.nextBillingAt, end),
      ),
    )
    .orderBy(asc(subscriptions.nextBillingAt));
}
export async function savePurchaseRecord(
  kind: Kind,
  input: unknown,
  id?: string,
  fileStorageKey?: string,
) {
  const actor = await requireStaff();
  if (id) z.uuid().parse(id);
  // Solo el flujo de subida del servidor puede asignar claves de almacenamiento.
  if (fileStorageKey && !/^purchases\/[0-9a-f-]+\.pdf$/.test(fileStorageKey))
    throw new PurchaseError('Archivo no válido.');
  const schema =
    kind === 'proveedores'
      ? supplierSchema
      : kind === 'facturas'
        ? purchaseSchema
        : subscriptionSchema;
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new PurchaseError(validationMessage(parsed.error));
  return db.transaction(async (tx) => {
    const table =
      kind === 'proveedores' ? suppliers : kind === 'facturas' ? purchaseInvoices : subscriptions;
    if (id) {
      const [existing] = await tx
        .select({ id: table.id })
        .from(table)
        .where(and(eq(table.id, id), isNull(table.deletedAt)))
        .for('update');
      if (!existing) throw new PurchaseError('Registro no encontrado.');
    }
    if (kind !== 'proveedores') {
      const data =
        kind === 'facturas' ? purchaseSchema.parse(input) : subscriptionSchema.parse(input);
      const [supplier] = await tx
        .select({ id: suppliers.id })
        .from(suppliers)
        .where(and(eq(suppliers.id, data.supplierId), isNull(suppliers.deletedAt)))
        .for('share');
      if (!supplier) throw new PurchaseError('Selecciona un proveedor activo.');
    }
    let recordId: string;
    if (kind === 'proveedores') {
      const data = supplierSchema.parse(input);
      const [row] = id
        ? await tx
            .update(suppliers)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(suppliers.id, id))
            .returning()
        : await tx.insert(suppliers).values(data).returning();
      if (!row) throw new PurchaseError('No se pudo guardar el registro.');
      recordId = row.id;
    } else if (kind === 'facturas') {
      const data = purchaseSchema.parse(input);
      const [previous] = id
        ? await tx.select().from(purchaseInvoices).where(eq(purchaseInvoices.id, id))
        : [];
      const values = {
        ...data,
        totalCents: purchaseTotal(data.baseCents, data.vatCents, data.irpfCents),
        paidAt: data.status === 'paid' ? (previous?.paidAt ?? new Date()) : null,
        ...(fileStorageKey ? { fileStorageKey } : {}),
      };
      const [row] = id
        ? await tx
            .update(purchaseInvoices)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(purchaseInvoices.id, id))
            .returning()
        : await tx.insert(purchaseInvoices).values(values).returning();
      if (!row) throw new PurchaseError('No se pudo guardar el registro.');
      recordId = row.id;
    } else {
      const data = subscriptionSchema.parse(input);
      const [row] = id
        ? await tx
            .update(subscriptions)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(subscriptions.id, id))
            .returning()
        : await tx.insert(subscriptions).values(data).returning();
      if (!row) throw new PurchaseError('No se pudo guardar el registro.');
      recordId = row.id;
    }
    await tx.insert(auditLog).values({
      actorUserId: actor.id,
      action: `purchase.${kind}.${id ? 'updated' : 'created'}`,
      entityType: kind,
      entityId: recordId,
      diff: parsed.data,
    });
    return recordId;
  });
}
export async function deletePurchaseRecord(kind: Kind, id: string) {
  const actor = await requireStaff();
  z.uuid().parse(id);
  const table =
    kind === 'proveedores' ? suppliers : kind === 'facturas' ? purchaseInvoices : subscriptions;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(table)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(table.id, id), isNull(table.deletedAt)))
      .returning({ id: table.id });
    if (!row) throw new PurchaseError('Registro no encontrado.');
    await tx.insert(auditLog).values({
      actorUserId: actor.id,
      action: `purchase.${kind}.deleted`,
      entityType: kind,
      entityId: id,
      diff: { deleted: true },
    });
  });
}
export async function getPurchasePdf(id: string) {
  await requireStaff();
  z.uuid().parse(id);
  const [row] = await db
    .select()
    .from(purchaseInvoices)
    .where(and(eq(purchaseInvoices.id, id), isNull(purchaseInvoices.deletedAt)));
  if (!row?.fileStorageKey) throw new PurchaseError('Factura sin PDF adjunto.');
  const { getPresignedGetUrl } = await import('@/lib/storage/presigned');
  return getPresignedGetUrl(row.fileStorageKey, {
    filename: `factura-${row.number}.pdf`,
    contentType: 'application/pdf',
  });
}
