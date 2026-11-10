import 'server-only';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  contracts,
  contractItems,
  quotes,
  quoteItems,
  documentVersions,
  users,
  type DocumentSnapshot,
} from '@/lib/db/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Tx | typeof db;
export type DocumentEntityType = 'contract' | 'quote';

async function requireStaff(actorUserId?: string) {
  const session = await auth();
  if (!session?.user.role.startsWith('staff_') || (actorUserId && session.user.id !== actorUserId))
    throw new Error('Esta acción requiere rol staff.');
}
export async function snapshotContract(id: string, reader: Reader = db): Promise<DocumentSnapshot> {
  await requireStaff();
  const [row] = await reader
    .select()
    .from(contracts)
    .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)));
  if (!row) throw new Error('Contrato no encontrado.');
  const items = await reader
    .select()
    .from(contractItems)
    .where(eq(contractItems.contractId, id))
    .orderBy(asc(contractItems.sortOrder));
  return {
    title: row.title,
    terms: row.terms,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    items: items.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitPriceCents: item.unitPriceCents,
      vatRate: null,
      irpfRate: null,
      serviceId: item.serviceId,
    })),
  };
}
export async function snapshotQuote(id: string, reader: Reader = db): Promise<DocumentSnapshot> {
  await requireStaff();
  const [row] = await reader
    .select()
    .from(quotes)
    .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)));
  if (!row) throw new Error('Presupuesto no encontrado.');
  const items = await reader
    .select()
    .from(quoteItems)
    .where(eq(quoteItems.quoteId, id))
    .orderBy(asc(quoteItems.sortOrder));
  return {
    title: row.title,
    notes: row.notes,
    validFrom: null,
    validUntil: row.validUntil,
    items: items.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitPriceCents: item.unitPriceCents,
      vatRate: Number(item.vatRate),
      irpfRate: Number(item.irpfRate),
      serviceId: item.serviceId,
    })),
  };
}
export async function recordVersion(
  entityType: DocumentEntityType,
  entityId: string,
  actorUserId: string,
  transaction?: Tx,
) {
  await requireStaff(actorUserId);
  const record = async (tx: Tx) => {
    const table = entityType === 'contract' ? contracts : quotes;
    // El mismo bloqueo de fila protege envío, edición y max+1.
    const [document] = await tx
      .select({ id: table.id })
      .from(table)
      .where(and(eq(table.id, entityId), isNull(table.deletedAt)))
      .for('update');
    if (!document) throw new Error('Documento no encontrado.');
    const snapshot = await (entityType === 'contract'
      ? snapshotContract(entityId, tx)
      : snapshotQuote(entityId, tx));
    const [counter] = await tx
      .select({ next: sql<number>`coalesce(max(${documentVersions.versionNumber}), 0) + 1` })
      .from(documentVersions)
      .where(
        and(eq(documentVersions.entityType, entityType), eq(documentVersions.entityId, entityId)),
      );
    const [version] = await tx
      .insert(documentVersions)
      .values({ entityType, entityId, actorUserId, snapshot, versionNumber: counter?.next ?? 1 })
      .returning();
    if (!version) throw new Error('No se pudo registrar la versión.');
    return version;
  };
  return transaction ? record(transaction) : db.transaction(record);
}
export async function listVersions(entityType: DocumentEntityType, entityId: string) {
  await requireStaff();
  return db
    .select({
      id: documentVersions.id,
      versionNumber: documentVersions.versionNumber,
      snapshot: documentVersions.snapshot,
      createdAt: documentVersions.createdAt,
      actorName: users.name,
    })
    .from(documentVersions)
    .innerJoin(users, eq(users.id, documentVersions.actorUserId))
    .where(
      and(eq(documentVersions.entityType, entityType), eq(documentVersions.entityId, entityId)),
    )
    .orderBy(desc(documentVersions.versionNumber));
}
export async function getVersion(
  entityType: DocumentEntityType,
  entityId: string,
  versionNumber: number,
) {
  await requireStaff();
  const [version] = await db
    .select({ snapshot: documentVersions.snapshot })
    .from(documentVersions)
    .where(
      and(
        eq(documentVersions.entityType, entityType),
        eq(documentVersions.entityId, entityId),
        eq(documentVersions.versionNumber, versionNumber),
      ),
    );
  return version?.snapshot ?? null;
}
