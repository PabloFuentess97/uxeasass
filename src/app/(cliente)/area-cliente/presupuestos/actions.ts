'use server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { acceptQuote, rejectQuote, mapQuoteError } from '@/lib/quotes/service';
import type { QuoteActionState } from '@/lib/quotes/validation';
import { getClientIp } from '@/lib/rate-limit';
export async function respondQuoteAction(
  id: string,
  _prev: QuoteActionState,
  data: FormData,
): Promise<QuoteActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('client_'))
    return { status: 'error', message: 'Inicia sesión como cliente.' };
  const parsed = z
    .object({ id: z.uuid(), decision: z.enum(['accept', 'reject']), consent: z.literal('on') })
    .safeParse({ id, decision: data.get('decision'), consent: data.get('consent') });
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Confirma que has revisado el presupuesto y selecciona una respuesta.',
    };
  try {
    await (parsed.data.decision === 'accept' ? acceptQuote : rejectQuote)(
      id,
      session.user.id,
      await getClientIp(),
    );
    for (const path of [
      '/admin/presupuestos',
      `/admin/presupuestos/${id}`,
      '/area-cliente/presupuestos',
      `/area-cliente/presupuestos/${id}`,
    ])
      revalidatePath(path);
    return {
      status: 'success',
      message:
        parsed.data.decision === 'accept' ? 'Presupuesto aceptado.' : 'Presupuesto rechazado.',
    };
  } catch (error) {
    return mapQuoteError(error);
  }
}
