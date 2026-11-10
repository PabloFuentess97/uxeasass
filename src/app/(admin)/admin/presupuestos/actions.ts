'use server';

import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  createQuote,
  updateQuote,
  sendQuote,
  convertQuoteToInvoice,
  mapQuoteError,
} from '@/lib/quotes/service';
import {
  createQuoteSchema,
  quoteFieldErrors,
  type QuoteActionState,
} from '@/lib/quotes/validation';

async function saveQuoteAction(
  editingId: string | null,
  _prev: QuoteActionState,
  formData: FormData,
): Promise<QuoteActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('staff_'))
    return { status: 'error', message: 'Esta acción requiere rol staff.' };
  const itemsMap = new Map<number, Record<string, FormDataEntryValue>>();
  for (const [key, value] of formData.entries()) {
    const match = key.match(
      /^items\[(\d+)\]\[(description|serviceId|quantity|unitPriceCents|vatRate|irpfRate)\]$/,
    );
    if (!match) continue;
    const index = Number(match[1]);
    const field = match[2];
    if (!field) continue;
    if (!itemsMap.has(index)) itemsMap.set(index, {});
    itemsMap.get(index)![field] = value;
  }
  const parsed = createQuoteSchema.safeParse(
    {
      customerId: formData.get('customerId'),
      title: formData.get('title'),
      notes: formData.get('notes'),
      validUntil: formData.get('validUntil'),
      items: [...itemsMap.entries()].sort(([a], [b]) => a - b).map(([, item]) => item),
    },
    { error: z.locales.es().localeError },
  );
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Revisa los datos del formulario.',
      fieldErrors: quoteFieldErrors(parsed.error),
    };
  let id: string;
  try {
    const quote = editingId
      ? (await updateQuote(editingId, parsed.data, session.user.id), { id: editingId })
      : await createQuote(parsed.data, session.user.id);
    id = quote.id;
  } catch (error) {
    return mapQuoteError(error);
  }
  revalidatePath('/admin/presupuestos');
  revalidatePath('/area-cliente/presupuestos');
  revalidatePath(`/admin/presupuestos/${id}`);
  revalidatePath(`/area-cliente/presupuestos/${id}`);
  redirect(`/admin/presupuestos/${id}`);
}

export async function sendQuoteAction(
  id: string,
  _prev: QuoteActionState,
  _data: FormData,
): Promise<QuoteActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('staff_'))
    return { status: 'error', message: 'Esta acción requiere rol staff.' };
  if (!z.uuid().safeParse(id).success)
    return { status: 'error', message: 'Presupuesto no encontrado.' };
  try {
    await sendQuote(id, session.user.id);
    revalidatePath('/admin/presupuestos');
    revalidatePath(`/admin/presupuestos/${id}`);
    revalidatePath('/area-cliente/presupuestos');
    revalidatePath(`/area-cliente/presupuestos/${id}`);
    return {
      status: 'success',
      message: 'Presupuesto enviado. El cliente ya puede consultarlo y aceptarlo desde su panel.',
    };
  } catch (error) {
    return mapQuoteError(error);
  }
}

export async function convertQuoteAction(
  id: string,
  _prev: QuoteActionState,
  _data: FormData,
): Promise<QuoteActionState> {
  let invoiceId: string;
  try {
    const session = await auth();
    if (!session?.user.role.startsWith('staff_'))
      return { status: 'error', message: 'Esta acción requiere rol staff.' };
    invoiceId = await convertQuoteToInvoice(id, session.user.id);
  } catch (error) {
    return mapQuoteError(error);
  }
  for (const path of [
    '/admin/presupuestos',
    `/admin/presupuestos/${id}`,
    '/area-cliente/presupuestos',
    `/area-cliente/presupuestos/${id}`,
    '/admin/facturas',
    '/area-cliente/facturas',
  ])
    revalidatePath(path);
  redirect(`/admin/facturas/${invoiceId}`);
}

export async function createQuoteAction(prev: QuoteActionState, formData: FormData) {
  return saveQuoteAction(null, prev, formData);
}
export async function updateQuoteAction(id: string, prev: QuoteActionState, formData: FormData) {
  return saveQuoteAction(id, prev, formData);
}
