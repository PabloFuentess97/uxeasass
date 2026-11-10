'use client';
import { useActionState, useState } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { FormFeedback, FormField, FormSection, SubmitButton } from '@/components/ui/form-parts';
import { credentialTypes } from '@/lib/credentials/validation';
import type { listCredentials } from '@/lib/credentials/service';
import { saveCredentialAction } from '@/app/(admin)/admin/credenciales/actions';

type Credential = Awaited<ReturnType<typeof listCredentials>>[number];

export function CredentialForm({
  customers,
  credential,
}: {
  customers: { id: string; legalName: string }[];
  credential?: Credential;
}) {
  const [state, action, pending] = useActionState(
    saveCredentialAction.bind(null, credential?.id ?? null),
    {},
  );
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-6" noValidate>
      <FormSection title="Identificación">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField id="customerId" label="Cliente" required className="md:col-span-2">
            <Select name="customerId" defaultValue={credential?.customerId ?? ''} required>
              <SelectTrigger id="customerId">
                <SelectValue placeholder="Selecciona un cliente" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.legalName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="name" label="Nombre" required>
            <Input
              id="name"
              name="name"
              required
              maxLength={200}
              defaultValue={credential?.name ?? ''}
              placeholder="VPS Producción"
            />
          </FormField>
          <FormField id="type" label="Tipo">
            <Select name="type" defaultValue={credential?.type ?? 'vps'}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {credentialTypes.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Acceso">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              ['host', 'Host'],
              ['port', 'Puerto'],
              ['username', 'Usuario'],
            ] as const
          ).map(([key, label]) => (
            <FormField key={key} id={key} label={label}>
              <Input
                id={key}
                name={key}
                defaultValue={credential?.[key] ?? ''}
                maxLength={key === 'port' ? 20 : 500}
                autoComplete="off"
              />
            </FormField>
          ))}
          <FormField
            id="secret"
            label={credential ? 'Secreto (déjalo vacío para conservarlo)' : 'Secreto'}
            required={!credential}
            hint="Contraseña o token. Se guarda cifrado (AES-256-GCM)."
            className="md:col-span-3"
          >
            <div className="flex gap-2">
              <Input
                id="secret"
                name="secret"
                type={show ? 'text' : 'password'}
                required={!credential}
                maxLength={65536}
                autoComplete="new-password"
              />
              <Button
                type="button"
                variant="secondary"
                aria-pressed={show}
                onClick={() => setShow(!show)}
              >
                {show ? 'Ocultar' : 'Mostrar'}
              </Button>
            </div>
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Opciones">
        <FormField id="notes" label="Notas">
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={10000}
            defaultValue={credential?.notes ?? ''}
          />
        </FormField>
        <label className="mt-3 flex items-center gap-2 text-sm text-[var(--color-fg)] cursor-pointer">
          <Checkbox name="visibleToClient" defaultChecked={credential?.visibleToClient ?? false} />
          Visible para el cliente
        </label>
      </FormSection>

      {state.error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {state.error}
        </p>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--color-fg-muted)]">
          Introduce contraseñas y tokens únicamente en el campo Secreto.
        </p>
        <SubmitButton loadingLabel="Guardando…">Guardar credencial</SubmitButton>
      </div>
    </form>
  );
}
