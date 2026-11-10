'use client';
import { useActionState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { submitSurveyAction } from './survey-action';

export function SurveyForm({ ticketId, score }: { ticketId: string; score?: number }) {
  const [state, action, pending] = useActionState(submitSurveyAction.bind(null, ticketId), {
    status: 'idle',
  });
  return (
    <section
      aria-label="Valoración de la atención"
      className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      {score !== undefined || state.status === 'success' ? (
        <div role="status" className="flex items-center gap-2 text-[var(--color-success)]">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
          <p>
            Gracias por tu valoración.
            {score !== undefined && (
              <>
                {' '}
                Puntuación registrada: <span className="tnum">{score}/10</span>.
              </>
            )}
          </p>
        </div>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <fieldset disabled={pending}>
            <legend className="mb-3 font-semibold text-[var(--color-fg-strong)]">
              ¿Qué probabilidad hay de que nos recomiendes?
            </legend>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 11 }, (_, value) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="score"
                    value={value}
                    required
                    className="peer sr-only"
                  />
                  <span className="tnum flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border)] text-[var(--color-fg)] peer-checked:bg-[var(--color-accent)] peer-checked:text-[var(--color-accent-fg)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-accent)] hover:bg-[var(--color-bg-subtle)]">
                    {value}
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-sm text-[var(--color-fg-muted)]">
              <span>Nada probable (0)</span>
              <span>Muy probable (10)</span>
            </div>
          </fieldset>
          <div>
            <label htmlFor="survey-comment" className="mb-2 block text-sm text-[var(--color-fg)]">
              Comentario (opcional)
            </label>
            <Textarea
              id="survey-comment"
              name="comment"
              rows={3}
              maxLength={5000}
              disabled={pending}
            />
          </div>
          {state.status === 'error' && (
            <p role="alert" className="flex items-center gap-2 text-sm text-[var(--color-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              {state.message}
            </p>
          )}
          <Button type="submit" variant="accent" disabled={pending} loading={pending}>
            {pending ? 'Enviando…' : 'Enviar valoración'}
          </Button>
        </form>
      )}
    </section>
  );
}
