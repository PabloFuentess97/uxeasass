'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { sendQuoteAction, convertQuoteAction } from '../actions';
import type { QuoteActionState } from '@/lib/quotes/validation';

export function SendQuoteForm({ id, convert = false }: { id: string; convert?: boolean }) {
  const [state, action, pending] = useActionState(
    (convert ? convertQuoteAction : sendQuoteAction).bind(null, id),
    {
      status: 'idle',
    } as QuoteActionState,
  );
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <p className="text-sm text-[var(--color-fg-muted)]">
        {convert
          ? 'Se creará una factura en borrador con las líneas del presupuesto.'
          : 'El cliente podrá aceptar o rechazar el presupuesto desde su panel.'}
      </p>
      <Button type="submit" variant="accent" disabled={pending}>
        {pending ? 'Procesando…' : convert ? 'Convertir a factura' : 'Enviar al cliente'}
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
