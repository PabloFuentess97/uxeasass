'use server';
import { randomUUID } from 'node:crypto';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getS3Client } from '@/lib/storage/s3';
import {
  deletePurchaseRecord,
  savePurchaseRecord,
  requireStaff,
  PurchaseError,
} from '@/lib/purchases/service';
import {
  validationMessage,
  supplierSchema,
  purchaseSchema,
  subscriptionSchema,
  type Kind,
} from '@/lib/purchases/validation';
import { eurosToCents } from '@/lib/purchases/calculations';
export type ActionState = { status: 'idle' | 'success' | 'error'; message?: string };
export async function saveAction(
  kind: Kind,
  id: string | undefined,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  let uploadedKey: string | undefined;
  try {
    await requireStaff();
    z.enum(['proveedores', 'facturas', 'suscripciones']).parse(kind);
    const raw: Record<string, unknown> = Object.fromEntries(form);
    if (id) z.uuid().parse(id);
    for (const key of kind === 'facturas'
      ? ['base', 'vat', 'irpf']
      : kind === 'suscripciones'
        ? ['cost']
        : []) {
      try {
        raw[`${key}Cents`] = eurosToCents(String(form.get(`${key}Amount`) ?? ''));
      } catch {
        throw new PurchaseError(
          'Revisa los importes: utiliza euros con un máximo de dos decimales.',
        );
      }
    }
    const validation = (
      kind === 'proveedores'
        ? supplierSchema
        : kind === 'facturas'
          ? purchaseSchema
          : subscriptionSchema
    ).safeParse(raw);
    if (!validation.success) throw new PurchaseError(validationMessage(validation.error));
    const file = form.get('pdf');
    if (kind === 'facturas' && file instanceof File && file.size > 0) {
      if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024)
        throw new PurchaseError('Adjunta un PDF de hasta 10 MB.');
      const body = Buffer.from(await file.arrayBuffer());
      if (body.subarray(0, 5).toString() !== '%PDF-')
        throw new PurchaseError('El archivo no es un PDF válido.');
      const s3 = getS3Client();
      if (!s3) throw new PurchaseError('MinIO/S3 no está configurado.');
      const key = `purchases/${randomUUID()}.pdf`;
      await s3.client.send(
        new PutObjectCommand({
          Bucket: s3.config.bucket,
          Key: key,
          Body: body,
          ContentType: 'application/pdf',
        }),
      );
      uploadedKey = key;
    }
    await savePurchaseRecord(kind, raw, id, uploadedKey);
  } catch (error) {
    if (uploadedKey) {
      const s3 = getS3Client();
      if (s3)
        await s3.client
          .send(new DeleteObjectCommand({ Bucket: s3.config.bucket, Key: uploadedKey }))
          .catch(() => undefined);
    }
    const duplicate =
      error instanceof Error &&
      (('code' in error && error.code === '23505') ||
        ('cause' in error &&
          error.cause instanceof Error &&
          'code' in error.cause &&
          error.cause.code === '23505'));
    return {
      status: 'error',
      message:
        error instanceof PurchaseError
          ? error.message
          : duplicate
            ? 'Ya existe un proveedor con ese CIF/NIF.'
            : 'No se pudo guardar. Revisa los datos e inténtalo de nuevo.',
    };
  }
  revalidatePath('/admin/compras', 'layout');
  return { status: 'success', message: 'Registro guardado.' };
}
export async function deleteAction(kind: Kind, id: string): Promise<ActionState> {
  try {
    z.enum(['proveedores', 'facturas', 'suscripciones']).parse(kind);
    await deletePurchaseRecord(kind, id);
    revalidatePath('/admin/compras', 'layout');
    return { status: 'success', message: 'Registro eliminado.' };
  } catch (e) {
    return {
      status: 'error',
      message: e instanceof PurchaseError ? e.message : 'No se pudo eliminar.',
    };
  }
}
