'use client';

import { useActionState } from 'react';
import { Switch } from '@/components/ui/switch';
import { generateRecurringInvoicesAction, updateRecurringBillingSettingsAction, type ActionState } from './actions';
import { FormCard, FormFeedback, SaveButton } from './form-bits';

const initial: ActionState = { status: 'idle' };
export function RecurringBillingForm({ enabled, autoIssue }: { enabled: boolean; autoIssue: boolean }) {
  const [state, save, saving] = useActionState(updateRecurringBillingSettingsAction, initial);
  const [result, generate, generating] = useActionState(generateRecurringInvoicesAction, initial);
  return (
    <FormCard title="Facturas recurrentes" description="Se ejecuta una vez al día. La primera cuota se programa un mes después del inicio del servicio. Guarda las opciones antes de generar ahora.">
      <form action={save} className="flex flex-col gap-5">
        <label htmlFor="recurringBillingEnabled" className="flex items-center justify-between gap-4 text-sm text-[var(--color-fg)]">
          Generar facturas recurrentes automáticamente
          <Switch id="recurringBillingEnabled" name="recurringBillingEnabled" defaultChecked={enabled} disabled={saving || generating} />
        </label>
        <label htmlFor="recurringBillingAutoIssue" className="flex items-center justify-between gap-4 text-sm text-[var(--color-fg)]">
          Emitir automáticamente (en vez de dejarlas en borrador)
          <Switch id="recurringBillingAutoIssue" name="recurringBillingAutoIssue" defaultChecked={autoIssue} disabled={saving || generating} />
        </label>
        <FormFeedback state={state} />
        <SaveButton label="Guardar facturación recurrente" />
      </form>
      <form action={generate} className="mt-6 flex flex-col gap-4">
        <FormFeedback state={result} />
        <SaveButton label="Generar facturas recurrentes ahora" />
      </form>
    </FormCard>
  );
}
