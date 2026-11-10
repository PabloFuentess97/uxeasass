'use server';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { AssetError, uploadAsset, updateAsset, deleteAsset } from '@/lib/assets/service';
import { StorageNotConfiguredError } from '@/lib/storage/presigned';
export type AssetActionState = { status: 'idle' | 'success' | 'error'; message?: string };
export async function saveAssetAction(
  _prev: AssetActionState,
  form: FormData,
): Promise<AssetActionState> {
  const session = await auth();
  if (!session?.user) return { status: 'error', message: 'Inicia sesión para continuar.' };
  const id = String(form.get('id') || '');
  const input = {
    name: form.get('name'),
    kind: form.get('kind'),
    tags: String(form.get('tags') || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    notes: form.get('notes'),
  };
  try {
    // La validación del servicio también protege las llamadas fuera de la UI.
    const { assetMetadataSchema, uploadAssetSchema } = await import('@/lib/assets/validation');
    if (form.get('operation') === 'delete') await deleteAsset(id, session.user.id);
    else if (id) await updateAsset(id, assetMetadataSchema.parse(input), session.user.id);
    else
      await uploadAsset(
        uploadAssetSchema.parse({
          ...input,
          customerId: form.get('customerId'),
          file: form.get('file'),
        }),
        session.user.id,
      );
    revalidatePath('/admin/activos');
    revalidatePath('/area-cliente/activos');
    return { status: 'success', message: 'Cambios guardados.' };
  } catch (error) {
    if (!(error instanceof AssetError) && !(error instanceof StorageNotConfiguredError))
      console.error('[assets]', error);
    return {
      status: 'error',
      message:
        error instanceof AssetError || error instanceof StorageNotConfiguredError
          ? error.message
          : 'No se pudo guardar. Revisa los datos y el archivo (máximo 10 MB) e inténtalo de nuevo.',
    };
  }
}
