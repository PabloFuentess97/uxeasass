'use client';
import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { FormFeedback, FormField, FormSection, SubmitButton } from '@/components/ui/form-parts';
import type { MonitoredSite } from '@/lib/db/schema';
import { saveSiteAction, siteOperationAction, type ActionState } from './actions';

export function SiteForm({
  site,
  customers,
}: {
  site?: MonitoredSite;
  customers: { id: string; legalName: string }[];
}) {
  const [state, action] = useActionState(saveSiteAction.bind(null, site?.id ?? null), {
    status: 'idle',
  } as ActionState);
  const router = useRouter();
  useEffect(() => {
    if (!site && state.status === 'success' && state.id)
      router.push(`/admin/monitorizacion/${state.id}`);
  }, [state, site, router]);
  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined;

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-6" noValidate>
      <FormSection title="Sitio">
        <div className="grid grid-cols-1 gap-4">
          <FormField id="name" label="Nombre" required error={fieldErrors?.name}>
            <Input
              id="name"
              name="name"
              required
              defaultValue={site?.name ?? ''}
              invalid={!!fieldErrors?.name}
              placeholder="Web del cliente"
            />
          </FormField>
          <FormField id="url" label="URL completa" required error={fieldErrors?.url}>
            <Input
              id="url"
              name="url"
              type="url"
              required
              defaultValue={site?.url ?? ''}
              invalid={!!fieldErrors?.url}
              placeholder="https://www.ejemplo.com"
              className="font-mono"
            />
          </FormField>
          <FormField id="domain" label="Dominio (sin protocolo)" error={fieldErrors?.domain}>
            <Input
              id="domain"
              name="domain"
              defaultValue={site?.domain ?? ''}
              invalid={!!fieldErrors?.domain}
              placeholder="ejemplo.com"
              className="font-mono"
            />
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Monitorización">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            id="checkIntervalMinutes"
            label="Intervalo (minutos)"
            required
            error={fieldErrors?.checkIntervalMinutes}
          >
            <Input
              id="checkIntervalMinutes"
              name="checkIntervalMinutes"
              type="number"
              required
              min={1}
              max={1440}
              defaultValue={site?.checkIntervalMinutes ?? 5}
              invalid={!!fieldErrors?.checkIntervalMinutes}
              className="font-mono tnum"
            />
          </FormField>
          <FormField
            id="domainExpiresAt"
            label="Caducidad del dominio"
            error={fieldErrors?.domainExpiresAt}
          >
            <Input
              id="domainExpiresAt"
              name="domainExpiresAt"
              type="date"
              defaultValue={site?.domainExpiresAt ?? ''}
              invalid={!!fieldErrors?.domainExpiresAt}
              className="font-mono"
            />
          </FormField>
          <FormField id="customerId" label="Cliente" required error={fieldErrors?.customerId}>
            <Select name="customerId" defaultValue={site?.customerId ?? ''} required>
              <SelectTrigger id="customerId">
                <SelectValue placeholder="Selecciona un cliente" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.legalName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-sm text-[var(--color-fg)] cursor-pointer">
              <Switch name="enabled" defaultChecked={site?.enabled ?? true} />
              Monitorización activa
            </label>
          </div>
        </div>
      </FormSection>

      <FormSection title="Notas">
        <FormField id="notes" label="Notas">
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={5000}
            defaultValue={site?.notes ?? ''}
          />
        </FormField>
      </FormSection>

      <FormFeedback
        status={state.status}
        message={state.status === 'idle' ? undefined : state.message}
      />

      <SubmitButton>{site ? 'Guardar cambios' : 'Crear sitio'}</SubmitButton>
    </form>
  );
}

export function SiteOperation({
  id,
  operation,
}: {
  id: string;
  operation: 'check' | 'delete' | 'acknowledge';
}) {
  const [state, action, pending] = useActionState(siteOperationAction.bind(null, id, operation), {
    status: 'idle',
  } as ActionState);
  const router = useRouter();
  useEffect(() => {
    if (operation === 'delete' && state.status === 'success') router.push('/admin/monitorizacion');
  }, [operation, state, router]);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (operation === 'delete' && !window.confirm('¿Eliminar este sitio de la monitorización?'))
          event.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <Button
        type="submit"
        variant={operation === 'delete' ? 'destructive' : 'secondary'}
        disabled={pending}
      >
        {pending
          ? 'Procesando…'
          : operation === 'check'
            ? 'Comprobar ahora'
            : operation === 'delete'
              ? 'Eliminar sitio'
              : 'Reconocer alerta'}
      </Button>
      {state.status !== 'idle' && (
        <FormFeedback status={state.status} message={state.message} />
      )}
    </form>
  );
}
