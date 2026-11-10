'use server';

import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  createContract,
  updateContract,
  sendContract,
  mapContractError,
} from '@/lib/contracts/service';
import {
  createContractSchema,
  contractFieldErrors,
  type ContractActionState,
} from '@/lib/contracts/validation';

async function saveContractAction(
  editingId: string | null,
  _prev: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('staff_'))
    return { status: 'error', message: 'Esta acción requiere rol staff.' };
  const itemsMap = new Map<number, Record<string, FormDataEntryValue>>();
  for (const [key, value] of formData.entries()) {
    const match = key.match(/^items\[(\d+)\]\[(description|serviceId|quantity|unitPriceCents)\]$/);
    if (!match) continue;
    const index = Number(match[1]);
    const field = match[2];
    if (!field) continue;
    if (!itemsMap.has(index)) itemsMap.set(index, {});
    itemsMap.get(index)![field] = value;
  }
  const parsed = createContractSchema.safeParse(
    {
      customerId: formData.get('customerId'),
      title: formData.get('title'),
      terms: formData.get('terms'),
      validFrom: formData.get('validFrom'),
      validUntil: formData.get('validUntil'),
      items: [...itemsMap.entries()].sort(([a], [b]) => a - b).map(([, item]) => item),
    },
    { error: z.locales.es().localeError },
  );
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Revisa los datos del formulario.',
      fieldErrors: contractFieldErrors(parsed.error),
    };
  let id: string;
  try {
    const contract = editingId
      ? (await updateContract(editingId, parsed.data, session.user.id), { id: editingId })
      : await createContract(parsed.data, session.user.id);
    id = contract.id;
  } catch (error) {
    return mapContractError(error);
  }
  revalidatePath('/admin/contratos');
  revalidatePath(`/admin/contratos/${id}`);
  revalidatePath(`/area-cliente/contratos/${id}`);
  redirect(`/admin/contratos/${id}`);
}

export async function sendContractAction(
  id: string,
  _prev: ContractActionState,
  _data: FormData,
): Promise<ContractActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('staff_'))
    return { status: 'error', message: 'Esta acción requiere rol staff.' };
  if (!z.uuid().safeParse(id).success)
    return { status: 'error', message: 'Contrato no encontrado.' };
  try {
    await sendContract(id, session.user.id);
    revalidatePath('/admin/contratos');
    revalidatePath(`/admin/contratos/${id}`);
    revalidatePath('/area-cliente/contratos');
    revalidatePath(`/area-cliente/contratos/${id}`);
    return {
      status: 'success',
      message: 'Contrato enviado. El cliente ya puede consultarlo y firmarlo desde su panel.',
    };
  } catch (error) {
    return mapContractError(error);
  }
}

export async function createContractAction(prev: ContractActionState, formData: FormData) {
  return saveContractAction(null, prev, formData);
}
export async function updateContractAction(
  id: string,
  prev: ContractActionState,
  formData: FormData,
) {
  return saveContractAction(id, prev, formData);
}
