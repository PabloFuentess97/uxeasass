'use server';

import { z } from 'zod';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { signContract, mapContractError } from '@/lib/contracts/service';
import {
  signContractSchema,
  contractFieldErrors,
  type ContractActionState,
} from '@/lib/contracts/validation';
import { getClientIp } from '@/lib/rate-limit';

export async function signContractAction(
  id: string,
  _prev: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  const session = await auth();
  if (!session?.user.role.startsWith('client_'))
    return { status: 'error', message: 'Inicia sesión como cliente para firmar.' };
  const parsed = signContractSchema.safeParse(
    {
      id,
      name: formData.get('name'),
      consent: formData.get('consent'),
    },
    { error: z.locales.es().localeError },
  );
  if (!parsed.success)
    return {
      status: 'error',
      message: 'Revisa el nombre y acepta las condiciones para firmar.',
      fieldErrors: contractFieldErrors(parsed.error),
    };
  try {
    await signContract(parsed.data.id, session.user.id, parsed.data.name, await getClientIp());
    revalidatePath('/area-cliente/contratos');
    revalidatePath(`/area-cliente/contratos/${id}`);
    revalidatePath('/admin/contratos');
    revalidatePath(`/admin/contratos/${id}`);
    return { status: 'success', message: 'Contrato firmado. Ya puedes descargar el PDF firmado.' };
  } catch (error) {
    return mapContractError(error);
  }
}

export async function signContractsBatchAction(ids: string[], name: string, consent: boolean) {
  const session = await auth();
  if (!session?.user.role.startsWith('client_')) return { status: 'error' as const, message: 'Inicia sesión como cliente para firmar.' };
  if (consent !== true) return { status: 'error' as const, message: 'Acepta las condiciones de todos los contratos para continuar.' };
  try {
    const { signContractsBatch } = await import('@/lib/contracts/service');
    const summary = await signContractsBatch(ids, session.user.id, name, await getClientIp());
    revalidatePath('/area-cliente/contratos');
    revalidatePath('/admin/contratos');
    for (const id of ids) {
      revalidatePath(`/area-cliente/contratos/${id}`);
      revalidatePath(`/admin/contratos/${id}`);
    }
    return { status: 'success' as const, summary };
  } catch (error) { return mapContractError(error); }
}
