import 'server-only';
import { randomUUID } from 'node:crypto';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { assets, auditLog, customers, customerUsers } from '@/lib/db/schema';
import { getS3Client } from '@/lib/storage/s3';
import { getPresignedGetUrl, StorageNotConfiguredError } from '@/lib/storage/presigned';
import { assetMetadataSchema, uploadAssetSchema } from './validation';

export class AssetError extends Error {}
async function staff(actorUserId: string) {
  const session = await auth();
  if (session?.user.id !== actorUserId || !session.user.role.startsWith('staff_'))
    throw new AssetError('Esta acción requiere rol staff.');
}
async function access(customerId?: string) {
  const session = await auth();
  if (!session?.user) throw new AssetError('Inicia sesión para consultar los activos.');
  if (customerId && !z.uuid().safeParse(customerId).success)
    throw new AssetError('Cliente no válido.');
  const role = session.user.role;
  if (!role.startsWith('staff_') && !role.startsWith('client_'))
    throw new AssetError('No tienes acceso a los activos.');
  return and(
    isNull(assets.deletedAt),
    isNull(customers.deletedAt),
    customerId ? eq(assets.customerId, customerId) : undefined,
    role.startsWith('staff_')
      ? undefined
      : inArray(
          assets.customerId,
          db
            .select({ id: customerUsers.customerId })
            .from(customerUsers)
            .where(eq(customerUsers.userId, session.user.id)),
        ),
  );
}
export async function listAssets(customerId?: string) {
  const filter = await access(customerId);
  return db
    .select({ asset: assets, customerName: customers.legalName })
    .from(assets)
    .innerJoin(customers, eq(customers.id, assets.customerId))
    .where(filter)
    .orderBy(desc(assets.createdAt));
}
export async function uploadAsset(input: z.input<typeof uploadAssetSchema>, actorUserId: string) {
  await staff(actorUserId);
  const parsed = uploadAssetSchema.safeParse(input);
  if (!parsed.success)
    throw new AssetError('Revisa los datos y selecciona un archivo de hasta 10 MB.');
  const { file, ...data } = parsed.data;
  const [customer] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.id, data.customerId), isNull(customers.deletedAt)));
  if (!customer) throw new AssetError('Cliente no encontrado.');
  const s3 = getS3Client();
  if (!s3) throw new StorageNotConfiguredError();
  const storageKey = `assets/${data.customerId}/${randomUUID()}/${file.name.replace(/[^\w.\-]/g, '_').slice(0, 200)}`;
  const mimeType = file.type || 'application/octet-stream';
  await s3.client.send(
    new PutObjectCommand({
      Bucket: s3.config.bucket,
      Key: storageKey,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: mimeType,
    }),
  );
  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(assets)
        .values({
          ...data,
          storageKey,
          mimeType,
          sizeBytes: file.size,
          uploadedByUserId: actorUserId,
        })
        .returning();
      if (!created) throw new AssetError('No se pudo registrar el activo.');
      await tx
        .insert(auditLog)
        .values({
          actorUserId,
          action: 'asset.uploaded',
          entityType: 'asset',
          entityId: created.id,
          diff: data,
        });
      return created;
    });
  } catch (error) {
    try {
      await s3.client.send(new DeleteObjectCommand({ Bucket: s3.config.bucket, Key: storageKey }));
    } catch (cleanupError) {
      console.error('[assets] No se pudo limpiar la subida', cleanupError);
    }
    throw error;
  }
}
async function mutate(
  id: string,
  actorUserId: string,
  data: Partial<typeof assets.$inferInsert>,
  action: string,
) {
  await staff(actorUserId);
  if (!z.uuid().safeParse(id).success) throw new AssetError('Activo no encontrado.');
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select()
      .from(assets)
      .where(and(eq(assets.id, id), isNull(assets.deletedAt)))
      .for('update');
    if (!before) throw new AssetError('Activo no encontrado.');
    await tx
      .update(assets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(assets.id, id));
    await tx
      .insert(auditLog)
      .values({
        actorUserId,
        action,
        entityType: 'asset',
        entityId: id,
        diff: { before, changes: data },
      });
  });
}
export async function updateAsset(
  id: string,
  input: z.input<typeof assetMetadataSchema>,
  actorUserId: string,
) {
  const parsed = assetMetadataSchema.safeParse(input);
  if (!parsed.success) throw new AssetError('Revisa el nombre, tipo, etiquetas y notas.');
  return mutate(id, actorUserId, parsed.data, 'asset.updated');
}
export async function deleteAsset(id: string, actorUserId: string) {
  return mutate(id, actorUserId, { deletedAt: new Date() }, 'asset.deleted');
}
export async function getAssetDownloadUrl(id: string, preview = false) {
  if (!z.uuid().safeParse(id).success) throw new AssetError('Activo no encontrado.');
  const filter = await access();
  const [row] = await db
    .select({ asset: assets })
    .from(assets)
    .innerJoin(customers, eq(customers.id, assets.customerId))
    .where(and(filter, eq(assets.id, id)));
  if (!row) throw new AssetError('Activo no encontrado.');
  const a = row.asset;
  const safePreview =
    preview &&
    ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'].includes(a.mimeType) &&
    ['image', 'logo'].includes(a.kind);
  if (preview && !safePreview) throw new AssetError('Vista previa no disponible.');
  return getPresignedGetUrl(a.storageKey, {
    expiresIn: 300,
    ...(safePreview ? { contentType: a.mimeType } : { filename: a.name }),
  });
}
