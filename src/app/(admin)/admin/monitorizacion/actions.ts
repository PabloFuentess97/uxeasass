'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { and, eq, isNull } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { customers, monitoredSites, monitoringAlerts } from '@/lib/db/schema';
import { siteSchema } from '@/lib/monitoring/validation';
import { checkSite, checkSslAndDomains } from '@/lib/monitoring/checks';

export type ActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string; id?: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string> };
const invalid: ActionState = { status: 'error', message: 'Sesión o identificador no válido.' };
async function staff() {
  const session = await auth();
  return !!session?.user.role.startsWith('staff_');
}
function refresh(id?: string) {
  revalidatePath('/admin/monitorizacion');
  if (id) revalidatePath(`/admin/monitorizacion/${id}`);
}

export async function saveSiteAction(
  id: string | null,
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!(await staff()) || (id !== null && !z.uuid().safeParse(id).success)) return invalid;
  const parsed = siteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Revisa los datos del formulario.',
      fieldErrors: Object.fromEntries(
        parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
      ),
    };
  try {
    const [customer] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.id, parsed.data.customerId), isNull(customers.deletedAt)));
    if (!customer)
      return { status: 'error', message: 'El cliente seleccionado no está disponible.' };
    const data = {
      ...parsed.data,
      domain: parsed.data.domain || null,
      domainExpiresAt: parsed.data.domainExpiresAt || null,
      notes: parsed.data.notes || null,
      updatedAt: new Date(),
    };
    let savedId: string;
    if (id) {
      const [previous] = await db
        .select()
        .from(monitoredSites)
        .where(and(eq(monitoredSites.id, id), isNull(monitoredSites.deletedAt)));
      if (!previous) return { status: 'error', message: 'Sitio no encontrado.' };
      const [saved] = await db
        .update(monitoredSites)
        .set({
          ...data,
          ...(previous.url !== data.url
            ? { lastStatus: 'unknown' as const, lastCheckedAt: null, sslExpiresAt: null }
            : {}),
        })
        .where(and(eq(monitoredSites.id, id), isNull(monitoredSites.deletedAt)))
        .returning({ id: monitoredSites.id });
      if (!saved) return { status: 'error', message: 'Sitio no encontrado.' };
      savedId = saved.id;
    } else {
      const [saved] = await db
        .insert(monitoredSites)
        .values(data)
        .returning({ id: monitoredSites.id });
      if (!saved) throw new Error('Insert failed');
      savedId = saved.id;
    }
    refresh(savedId);
    return { status: 'success', message: 'Sitio guardado.', id: savedId };
  } catch (error: unknown) {
    console.error('[monitor-save]', error);
    return { status: 'error', message: 'No se pudo guardar el sitio. Inténtalo de nuevo.' };
  }
}

export async function siteOperationAction(
  id: string,
  operation: 'check' | 'delete' | 'acknowledge',
  _previous: ActionState,
  _form: FormData,
): Promise<ActionState> {
  if (
    !(await staff()) ||
    !z.uuid().safeParse(id).success ||
    !z.enum(['check', 'delete', 'acknowledge']).safeParse(operation).success
  )
    return invalid;
  try {
    if (operation === 'acknowledge') {
      const [alert] = await db
        .update(monitoringAlerts)
        .set({ acknowledgedAt: new Date() })
        .where(and(eq(monitoringAlerts.id, id), isNull(monitoringAlerts.acknowledgedAt)))
        .returning({ siteId: monitoringAlerts.siteId });
      if (!alert) return { status: 'error', message: 'La alerta ya no está pendiente.' };
      refresh(alert.siteId);
    } else {
      const [site] = await db
        .select()
        .from(monitoredSites)
        .where(and(eq(monitoredSites.id, id), isNull(monitoredSites.deletedAt)));
      if (!site) return { status: 'error', message: 'Sitio no encontrado.' };
      if (operation === 'delete')
        await db
          .update(monitoredSites)
          .set({ deletedAt: new Date(), enabled: false, updatedAt: new Date() })
          .where(eq(monitoredSites.id, id));
      else {
        if (!site.enabled)
          return { status: 'error', message: 'Activa el sitio antes de comprobarlo.' };
        await checkSite(id, true);
        await checkSslAndDomains(id);
      }
      refresh(id);
    }
    return {
      status: 'success',
      message:
        operation === 'check'
          ? 'Comprobación completada.'
          : operation === 'delete'
            ? 'Sitio eliminado.'
            : 'Alerta reconocida.',
    };
  } catch (error: unknown) {
    console.error('[monitor-action]', error);
    return { status: 'error', message: 'No se pudo completar la operación. Inténtalo de nuevo.' };
  }
}
