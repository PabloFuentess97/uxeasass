'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { sendContractAction } from '../actions';
import type { ContractActionState } from '@/lib/contracts/validation';

export function SendContractForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(sendContractAction.bind(null, id), {
    status: 'idle',
  } as ContractActionState);
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <p className="text-sm text-[var(--color-fg-muted)]">
        Al enviarlo, el contrato estará disponible para su firma en el panel del cliente.
      </p>
      <Button type="submit" variant="accent" disabled={pending}>
        {pending ? 'Enviando…' : 'Enviar al cliente'}
      </Button>
      {state.status !== 'idle' && (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          className={
            state.status === 'error'
              ? 'text-sm text-[var(--color-danger)]'
              : 'text-sm text-[var(--color-success)]'
          }
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
