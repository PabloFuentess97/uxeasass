import 'server-only';
import { and, eq, isNull, desc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { credentials, customerUsers, customers, users, auditLog } from '@/lib/db/schema';
import { encryptSecret, decryptSecret } from './crypto';
import { credentialSchema, credentialUpdateSchema } from './validation';

// Proyección explícita: ni el cifrado ni el secreto salen de un listado.
const metadata = {
  id: credentials.id,
  customerId: credentials.customerId,
  name: credentials.name,
  type: credentials.type,
  host: credentials.host,
  port: credentials.port,
  username: credentials.username,
  visibleToClient: credentials.visibleToClient,
  notes: credentials.notes,
  createdAt: credentials.createdAt,
  updatedAt: credentials.updatedAt,
  deletedAt: credentials.deletedAt,
};

async function actor(expectedId?: string, staffOnly = false) {
  const session = await auth();
  if (!session?.user || (expectedId && session.user.id !== expectedId))
    throw new Error('Acceso denegado.');
  const [user] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)));
  if (!user || (staffOnly && !user.role.startsWith('staff_'))) throw new Error('Acceso denegado.');
  return user;
}

async function scope(user: Awaited<ReturnType<typeof actor>>) {
  if (user.role.startsWith('staff_')) return undefined;
  const memberships = await db
    .select({ id: customerUsers.customerId })
    .from(customerUsers)
    .innerJoin(customers, eq(customers.id, customerUsers.customerId))
    .where(and(eq(customerUsers.userId, user.id), isNull(customers.deletedAt)));
  return and(
    eq(credentials.visibleToClient, true),
    inArray(
      credentials.customerId,
      memberships.map((m) => m.id),
    ),
  );
}

export async function listCredentials(customerId?: string) {
  const user = await actor();
  if (customerId) z.uuid().parse(customerId);
  return db
    .select(metadata)
    .from(credentials)
    .where(
      and(
        isNull(credentials.deletedAt),
        await scope(user),
        customerId ? eq(credentials.customerId, customerId) : undefined,
      ),
    )
    .orderBy(desc(credentials.createdAt));
}

export async function createCredential(input: unknown, actorUserId: string) {
  await actor(actorUserId, true);
  const { secret, ...data } = credentialSchema.parse(input);
  const secretEncrypted = encryptSecret(secret);
  return db.transaction(async (tx) => {
    const [customer] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)));
    if (!customer) throw new Error('Cliente no disponible.');
    const [created] = await tx
      .insert(credentials)
      .values({ ...data, secretEncrypted, createdByUserId: actorUserId })
      .returning({ id: credentials.id });
    if (!created) throw new Error('No se pudo crear la credencial.');
    await tx
      .insert(auditLog)
      .values({
        actorUserId,
        action: 'credential.created',
        entityType: 'credential',
        entityId: created.id,
        diff: { credentialId: created.id },
      });
    return created;
  });
}

export async function updateCredential(id: string, input: unknown, actorUserId: string) {
  await actor(actorUserId, true);
  z.uuid().parse(id);
  const { secret, ...data } = credentialUpdateSchema.parse(input);
  const secretEncrypted = secret === undefined ? undefined : encryptSecret(secret);
  await db.transaction(async (tx) => {
    if (data.customerId) {
      const [customer] = await tx
        .select({ id: customers.id })
        .from(customers)
        .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)));
      if (!customer) throw new Error('Cliente no disponible.');
    }
    const [updated] = await tx
      .update(credentials)
      .set({
        ...data,
        ...(secretEncrypted === undefined ? {} : { secretEncrypted }),
        updatedAt: new Date(),
      })
      .where(and(eq(credentials.id, id), isNull(credentials.deletedAt)))
      .returning({ id: credentials.id });
    if (!updated) throw new Error('Credencial no disponible.');
    await tx
      .insert(auditLog)
      .values({
        actorUserId,
        action: 'credential.updated',
        entityType: 'credential',
        entityId: id,
        diff: { credentialId: id, secretChanged: secret !== undefined },
      });
  });
}

export async function deleteCredential(id: string, actorUserId: string) {
  await actor(actorUserId, true);
  z.uuid().parse(id);
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .update(credentials)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(credentials.id, id), isNull(credentials.deletedAt)))
      .returning({ id: credentials.id });
    if (!deleted) throw new Error('Credencial no disponible.');
    await tx
      .insert(auditLog)
      .values({
        actorUserId,
        action: 'credential.deleted',
        entityType: 'credential',
        entityId: id,
        diff: { credentialId: id },
      });
  });
}

export async function revealCredential(id: string, userId: string) {
  const user = await actor(userId);
  z.uuid().parse(id);
  const permission = await scope(user);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ secretEncrypted: credentials.secretEncrypted })
      .from(credentials)
      .where(and(eq(credentials.id, id), isNull(credentials.deletedAt), permission))
      .for('update');
    if (!row) throw new Error('Credencial no disponible.');
    const secret = decryptSecret(row.secretEncrypted);
    await tx
      .insert(auditLog)
      .values({
        actorUserId: user.id,
        action: 'credential.revealed',
        entityType: 'credential',
        entityId: id,
        diff: { credentialId: id },
      });
    return secret;
  });
}
