import { notifyDocument } from '@/lib/email/billing';
import 'server-only';
import { recordVersion, snapshotContract } from '@/lib/documents/versions';
import { updateContractSchema, type UpdateContractInput } from './validation';
import { isIP } from 'node:net';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import {
  auditLog,
  documentVersions,
  contracts,
  contractItems,
  contractEvents,
  customers,
  customerUsers,
  services,
  users,
} from '@/lib/db/schema';
import { getPresignedGetUrl, StorageNotConfiguredError } from '@/lib/storage/presigned';
import { getSettings } from '@/lib/db/queries/settings';
import { renderAndStoreContractPdf } from './contract-pdf';
import { createContractSchema, type CreateContractInput } from './validation';

export class ContractError extends Error {}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function validId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new ContractError('Contrato no encontrado.');
}
export function normalizeContractIp(ip: string): string | null {
  return isIP(ip) ? ip : null;
}
async function requireActor(actorUserId: string, role: 'staff_' | 'client_') {
  const session = await auth();
  if (!session?.user || session.user.id !== actorUserId || !session.user.role.startsWith(role)) {
    throw new ContractError('No tienes permiso para realizar esta acción.');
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
  await tx.insert(contractEvents).values({ contractId: id, actorUserId, action, ip, meta });
  await tx.insert(auditLog).values({
    actorUserId,
    action: `contract.${action}`,
    entityType: 'contract',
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
  if (!member) throw new ContractError('Contrato no encontrado.');
}

export async function createContract(input: CreateContractInput, actorUserId: string) {
  await requireActor(actorUserId, 'staff_');
  const parsed = createContractSchema.safeParse(input);
  if (!parsed.success) throw new ContractError('Revisa los datos del contrato.');
  const data = parsed.data;
  return db.transaction(async (tx) => {
    const [customer] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)))
      .limit(1);
    if (!customer) throw new ContractError('Cliente no encontrado.');
    for (const item of data.items) {
      if (!item.serviceId) continue;
      const [service] = await tx
        .select({ id: services.id })
        .from(services)
        .where(and(eq(services.id, item.serviceId), eq(services.customerId, data.customerId)))
        .limit(1);
      if (!service) throw new ContractError('El servicio no pertenece al cliente.');
    }
    const year = new Date().getUTCFullYear();
    // El bloqueo transaccional serializa la asignación incluso con varias instancias.
    await tx.execute(sql`select pg_advisory_xact_lock(73421, ${year})`);
    const prefix = `CON-${year}-`;
    const [counter] = await tx
      .select({
        next: sql<number>`coalesce(max(substring(${contracts.number} from '[0-9]+$')::integer), 0) + 1`,
      })
      .from(contracts)
      .where(sql`${contracts.number} like ${prefix + '%'}`);
    const number = prefix + String(counter?.next ?? 1).padStart(3, '0');
    const [created] = await tx
      .insert(contracts)
      .values({
        customerId: data.customerId,
        number,
        title: data.title,
        terms: data.terms,
        validFrom: data.validFrom,
        validUntil: data.validUntil,
      })
      .returning();
    if (!created) throw new Error('No se pudo insertar el contrato.');
    await tx.insert(contractItems).values(
      data.items.map((item, index) => ({
        contractId: created.id,
        description: item.description,
        quantity: String(item.quantity),
        unitPriceCents: item.unitPriceCents,
        serviceId: item.serviceId,
        sortOrder: index,
      })),
    );
    await recordVersion('contract', created.id, actorUserId, tx);
    await recordEvent(tx, created.id, actorUserId, 'created', null, { number });
    return created;
  });
}

export async function sendContract(id: string, actorUserId: string) {
  validId(id);
  await requireActor(actorUserId, 'staff_');
  const document = await db.transaction(async (tx) => {
    const [contract] = await tx
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)))
      .for('update');
    if (!contract) throw new ContractError('Contrato no encontrado.');
    if (contract.status !== 'draft')
      throw new ContractError('Solo puedes enviar contratos en borrador.');
    if (contract.validUntil && contract.validUntil < new Date().toISOString().slice(0, 10))
      throw new ContractError('La fecha final del contrato ya ha pasado.');
    await tx
      .update(contracts)
      .set({ status: 'sent', sentAt: new Date(), updatedAt: new Date() })
      .where(eq(contracts.id, id));
    await recordEvent(tx, id, actorUserId, 'sent');
    return contract;
  });
  await notifyDocument(document.customerId, document.number, 'contract');
}

export async function signContract(id: string, userId: string, name: string, ip: string) {
  validId(id);
  await requireActor(userId, 'client_');
  const parsedName = z.string().trim().min(3).max(200).safeParse(name);
  if (!parsedName.success) throw new ContractError('Indica tu nombre completo.');
  // Leer ajustes antes de abrir la transacción: el pool de desarrollo usa una conexión.
  const settings = await getSettings();
  return db.transaction(async (tx) => {
    const [contract] = await tx
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)))
      .for('update');
    if (!contract) throw new ContractError('Contrato no encontrado.');
    await requireMembership(tx, contract.customerId, userId);
    if (contract.status !== 'sent')
      throw new ContractError('Este contrato ya no está pendiente de firma.');
    if (contract.validUntil && contract.validUntil < new Date().toISOString().slice(0, 10))
      throw new ContractError('El plazo de vigencia del contrato ha finalizado.');
    const [customer] = await tx
      .select()
      .from(customers)
      .where(eq(customers.id, contract.customerId));
    if (!customer) throw new ContractError('Cliente no encontrado.');
    const items = await tx
      .select()
      .from(contractItems)
      .where(eq(contractItems.contractId, id))
      .orderBy(asc(contractItems.sortOrder));
    const signedAt = new Date();
    const signedIp = normalizeContractIp(ip);
    const signed = {
      ...contract,
      status: 'signed' as const,
      signedAt,
      signedName: parsedName.data,
      signedByUserId: userId,
      signedIp,
    };
    const pdfStorageKey = await renderAndStoreContractPdf({
      contract: signed,
      customer,
      items,
      settings,
    });
    await tx
      .update(contracts)
      .set({
        status: 'signed',
        signedAt,
        signedName: parsedName.data,
        signedByUserId: userId,
        signedIp,
        pdfStorageKey,
        updatedAt: signedAt,
      })
      .where(eq(contracts.id, id));
    await recordEvent(tx, id, userId, 'signed', signedIp, {
      signedName: parsedName.data,
      signedAt: signedAt.toISOString(),
      consent: true,
    });
  });
}

export async function declineContract(id: string, userId: string, ip: string) {
  validId(id);
  await requireActor(userId, 'client_');
  return db.transaction(async (tx) => {
    const [contract] = await tx
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)))
      .for('update');
    if (!contract) throw new ContractError('Contrato no encontrado.');
    await requireMembership(tx, contract.customerId, userId);
    if (contract.status !== 'sent')
      throw new ContractError('Este contrato ya no está pendiente de firma.');
    await tx
      .update(contracts)
      .set({ status: 'declined', updatedAt: new Date() })
      .where(eq(contracts.id, id));
    await recordEvent(tx, id, userId, 'declined', normalizeContractIp(ip));
  });
}

async function accessFilter(userId?: string) {
  const session = await auth();
  if (!session?.user) throw new ContractError('Inicia sesión para consultar los contratos.');
  if (userId) {
    if (session.user.id !== userId || !session.user.role.startsWith('client_'))
      throw new ContractError('No tienes acceso a estos contratos.');
    return and(
      isNull(contracts.deletedAt),
      inArray(contracts.status, ['draft', 'sent', 'signed', 'declined', 'expired']),
      inArray(
        contracts.customerId,
        db
          .select({ id: customerUsers.customerId })
          .from(customerUsers)
          .innerJoin(customers, eq(customers.id, customerUsers.customerId))
          .where(and(eq(customerUsers.userId, userId), isNull(customers.deletedAt))),
      ),
    );
  }
  if (!session.user.role.startsWith('staff_'))
    throw new ContractError('Esta acción requiere rol staff.');
  return isNull(contracts.deletedAt);
}

export async function listContracts(userId?: string) {
  const filter = await accessFilter(userId);
  return db
    .select({ contract: contracts, customerName: customers.legalName })
    .from(contracts)
    .innerJoin(customers, eq(customers.id, contracts.customerId))
    .where(filter)
    .orderBy(desc(contracts.createdAt));
}

export async function getContract(id: string, userId?: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const filter = await accessFilter(userId);
  const [row] = await db
    .select({ contract: contracts, customer: customers })
    .from(contracts)
    .innerJoin(customers, eq(customers.id, contracts.customerId))
    .where(and(eq(contracts.id, id), filter))
    .limit(1);
  if (!row) return null;
  const [items, events] = await Promise.all([
    db
      .select()
      .from(contractItems)
      .where(eq(contractItems.contractId, id))
      .orderBy(asc(contractItems.sortOrder)),
    db
      .select({ event: contractEvents, actorName: users.name })
      .from(contractEvents)
      .leftJoin(users, eq(users.id, contractEvents.actorUserId))
      .where(eq(contractEvents.contractId, id))
      .orderBy(asc(contractEvents.createdAt)),
  ]);
  return { ...row, items, events };
}

export async function recordContractView(id: string, userId: string, ip: string) {
  await requireActor(userId, 'client_');
  validId(id);
  await db.transaction(async (tx) => {
    const [contract] = await tx
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)))
      .for('update');
    if (!contract) throw new ContractError('Contrato no encontrado.');
    await requireMembership(tx, contract.customerId, userId);
    const [existing] = await tx
      .select({ id: contractEvents.id })
      .from(contractEvents)
      .where(
        and(
          eq(contractEvents.contractId, id),
          eq(contractEvents.actorUserId, userId),
          eq(contractEvents.action, 'viewed'),
        ),
      )
      .limit(1);
    if (!existing) await recordEvent(tx, id, userId, 'viewed', normalizeContractIp(ip));
  });
}

export async function getPdfUrl(id: string) {
  const session = await auth();
  if (!session?.user) throw new ContractError('Inicia sesión para descargar el contrato.');
  const isStaff = session.user.role.startsWith('staff_');
  const row = await getContract(id, isStaff ? undefined : session.user.id);
  if (!row) throw new ContractError('Contrato no encontrado.');

  let storageKey = row.contract.pdfStorageKey;
  if (!storageKey) {
    // Genera el PDF en el estado actual (borrador/sent, sin firma) si aún no existe.
    storageKey = await renderAndStoreContractPdf({
      contract: row.contract,
      customer: row.customer,
      items: row.items,
      settings: await getSettings(),
    });
    await db
      .update(contracts)
      .set({ pdfStorageKey: storageKey, updatedAt: new Date() })
      .where(eq(contracts.id, id));
  }

  return getPresignedGetUrl(storageKey, {
    expiresIn: 300,
    filename: `${row.contract.number}.pdf`,
    contentType: 'application/pdf',
  });
}

export function mapContractError(error: unknown): { status: 'error'; message: string } {
  if (error instanceof ContractError || error instanceof StorageNotConfiguredError)
    return { status: 'error', message: error.message };
  console.error('[contracts] Error:', error);
  return {
    status: 'error',
    message:
      'No se ha podido completar la operación. Inténtalo de nuevo; si persiste, contacta con Wyweb.',
  };
}

export async function updateContract(id: string, input: UpdateContractInput, actorUserId: string) {
  validId(id);
  await requireActor(actorUserId, 'staff_');
  const parsed = updateContractSchema.safeParse(input);
  if (!parsed.success) throw new ContractError('Revisa los datos del contrato.');
  const data = parsed.data;
  return db.transaction(async (tx) => {
    const [document] = await tx
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), isNull(contracts.deletedAt)))
      .for('update');
    if (!document) throw new ContractError('Contrato no encontrado.');
    if (document.status !== 'draft')
      throw new ContractError('Solo puedes editar contracts en borrador.');
    for (const item of data.items) {
      if (!item.serviceId) continue;
      const [service] = await tx
        .select({ id: services.id })
        .from(services)
        .where(and(eq(services.id, item.serviceId), eq(services.customerId, document.customerId)))
        .limit(1);
      if (!service) throw new ContractError('El servicio no pertenece al cliente.');
    }
    const before = await snapshotContract(id, tx);
    // Los documentos anteriores a esta funcionalidad conservan su estado original.
    const [existing] = await tx
      .select({ id: documentVersions.id })
      .from(documentVersions)
      .where(and(eq(documentVersions.entityType, 'contract'), eq(documentVersions.entityId, id)))
      .limit(1);
    if (!existing) await recordVersion('contract', id, actorUserId, tx);
    await tx
      .update(contracts)
      .set({
        title: data.title,
        terms: data.terms,
        validUntil: data.validUntil,
        validFrom: data.validFrom,
        pdfStorageKey: null,
        updatedAt: new Date(),
      })
      .where(eq(contracts.id, id));
    await tx.delete(contractItems).where(eq(contractItems.contractId, id));
    await tx.insert(contractItems).values(
      data.items.map((item, sortOrder) => ({
        contractId: id,
        description: item.description,
        quantity: String(item.quantity),
        unitPriceCents: item.unitPriceCents,
        serviceId: item.serviceId,
        sortOrder,
      })),
    );
    const version = await recordVersion('contract', id, actorUserId, tx);
    await recordEvent(tx, id, actorUserId, 'updated', null, {
      before,
      after: version.snapshot,
      versionNumber: version.versionNumber,
    });
    return version;
  });
}

/** Cada firma conserva su propia transacción, PDF y evento de auditoría. */
export async function signContractsBatch(ids: string[], userId: string, name: string, ip: string) {
  await requireActor(userId, 'client_');
  const parsed = z.object({ ids: z.array(z.uuid()).min(1), name: z.string().trim().min(3).max(200) }).safeParse({ ids, name });
  if (!parsed.success) throw new ContractError('Selecciona al menos un contrato e indica tu nombre completo (3 a 200 caracteres).');
  const failures: { id: string; reason: string }[] = [];
  let signed = 0;
  for (const id of new Set(parsed.data.ids)) {
    try {
      await signContract(id, userId, parsed.data.name, ip);
      signed++;
    } catch (error) {
      failures.push({ id, reason: mapContractError(error).message });
    }
  }
  return { signed, failed: failures.length, failures };
}
