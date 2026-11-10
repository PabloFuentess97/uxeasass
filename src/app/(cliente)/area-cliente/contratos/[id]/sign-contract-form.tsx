'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldError } from '@/components/ui/field';
import { signContractAction } from '../actions';
import type { ContractActionState } from '@/lib/contracts/validation';

export function SignContractForm({ id, defaultName }: { id: string; defaultName: string }) {
  const [state, action, pending] = useActionState(signContractAction.bind(null, id), {
    status: 'idle',
  } as ContractActionState);
  const [consent, setConsent] = useState(false);
  const errors = state.status === 'error' ? state.fieldErrors : undefined;
  if (state.status === 'success')
    return (
      <p role="status" className="text-sm text-[var(--color-success)]">
        {state.message}
      </p>
    );
  return (
    <form
      action={action}
      className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <h2 className="text-lg font-semibold text-[var(--color-fg-strong)]">Firmar contrato</h2>
      <p className="text-sm text-[var(--color-fg-muted)]">
        Revisa las condiciones antes de firmar. Registraremos tu nombre, la fecha y la IP de la
        conexión y podrás descargar el PDF firmado.
      </p>
      <fieldset disabled={pending} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="signed-name"
            className="text-sm font-medium text-[var(--color-fg-strong)]"
          >
            Nombre completo
          </label>
          <Input
            id="signed-name"
            name="name"
            autoComplete="name"
            defaultValue={defaultName}
            required
            minLength={3}
            maxLength={200}
            invalid={!!errors?.name}
            aria-describedby={errors?.name ? 'signed-name-error' : undefined}
          />
          {errors?.name && <FieldError id="signed-name-error">{errors.name}</FieldError>}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start gap-3">
            <Checkbox
              id="contract-consent"
              name="consent"
              value="on"
              checked={consent}
              onCheckedChange={(checked) => setConsent(checked === true)}
              required
              aria-describedby={errors?.consent ? 'consent-error' : undefined}
            />
            <label htmlFor="contract-consent" className="text-sm leading-relaxed">
              He leído y acepto los términos y condiciones del contrato
            </label>
          </div>
          {errors?.consent && <FieldError id="consent-error">{errors.consent}</FieldError>}
        </div>
        <Button
          type="submit"
          variant="accent"
          disabled={pending || !consent}
          className="self-start"
        >
          {pending ? 'Firmando y generando PDF…' : 'Firmar contrato'}
        </Button>
      </fieldset>
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {state.message}
        </p>
      )}
    </form>
  );
}
