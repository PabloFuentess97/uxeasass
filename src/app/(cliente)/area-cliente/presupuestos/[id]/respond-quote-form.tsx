'use client';
import { useActionState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { respondQuoteAction } from '../actions';
import type { QuoteActionState } from '@/lib/quotes/validation';
export function RespondQuoteForm({ id, expired = false }: { id: string; expired?: boolean }) {
  const [state, action, pending] = useActionState(respondQuoteAction.bind(null, id), {
    status: 'idle',
  } as QuoteActionState);
  return (
    <form
      action={action}
      className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex items-start gap-3 text-sm">
        <Checkbox id="quote-consent" name="consent" value="on" required disabled={pending} />
        <label htmlFor="quote-consent">He revisado el presupuesto y confirmo mi respuesta.</label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          name="decision"
          value="accept"
          variant="accent"
          disabled={pending || expired}
        >
          Aceptar presupuesto
        </Button>
        <Button
          type="submit"
          name="decision"
          value="reject"
          variant="secondary"
          disabled={pending}
          onClick={(event) => {
            if (!window.confirm('¿Confirmas que quieres rechazar este presupuesto?'))
              event.preventDefault();
          }}
        >
          Rechazar
        </Button>
      </div>
      {pending && <p role="status">Guardando respuesta…</p>}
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
