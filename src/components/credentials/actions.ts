'use server';
import { requireAuth } from '@/lib/auth/rbac';
import { revealCredential } from '@/lib/credentials/service';

export async function revealCredentialAction(
  id: string,
): Promise<{ secret: string } | { error: string }> {
  const session = await requireAuth();
  try {
    return { secret: await revealCredential(id, session.user.id) };
  } catch {
    return {
      error: 'No se pudo revelar la credencial. Comprueba tus permisos o contacta con el equipo.',
    };
  }
}
