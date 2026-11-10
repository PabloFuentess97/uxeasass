'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth/rbac';
import { createCredential, updateCredential, deleteCredential } from '@/lib/credentials/service';

export type CredentialFormState = { error?: string };
export async function saveCredentialAction(
  id: string | null,
  _state: CredentialFormState,
  form: FormData,
): Promise<CredentialFormState> {
  const session = await requireStaff();
  const input: Record<string, unknown> = {
    ...Object.fromEntries(form),
    visibleToClient: form.get('visibleToClient') === 'on',
  };
  if (id && input.secret === '') delete input.secret;
  try {
    if (id) await updateCredential(id, input, session.user.id);
    else await createCredential(input, session.user.id);
  } catch {
    return { error: 'No se pudo guardar. Revisa los campos y la configuración de cifrado.' };
  }
  revalidatePath('/admin/credenciales');
  revalidatePath('/area-cliente/credenciales');
  redirect('/admin/credenciales');
}
export async function deleteCredentialAction(id: string): Promise<{ error?: string }> {
  const session = await requireStaff();
  try {
    await deleteCredential(id, session.user.id);
  } catch {
    return { error: 'No se pudo eliminar la credencial. Inténtalo de nuevo.' };
  }
  revalidatePath('/admin/credenciales');
  revalidatePath('/area-cliente/credenciales');
  return {};
}
