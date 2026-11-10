'use client';
import { useActionState } from 'react';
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
import { FormFeedback, FormField, FormSection, SubmitButton } from '@/components/ui/form-parts';
import { assetKinds, assetLabels } from '@/lib/assets/validation';
import { saveAssetAction } from '@/app/(admin)/admin/activos/actions';
import type { assets } from '@/lib/db/schema';

export function AssetForm({
  asset,
  customers = [],
}: {
  asset?: typeof assets.$inferSelect;
  customers?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(saveAssetAction, { status: 'idle' });

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {asset ? (
        <input type="hidden" name="id" value={asset.id} />
      ) : (
        <FormSection title="Subida">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="customerId" label="Cliente" required className="md:col-span-2">
              <Select name="customerId" defaultValue="" required>
                <SelectTrigger id="customerId">
                  <SelectValue placeholder="Selecciona un cliente" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              id="file"
              label="Archivo (máximo 10 MB)"
              required
              className="md:col-span-2"
            >
              <Input id="file" name="file" type="file" required />
            </FormField>
          </div>
        </FormSection>
      )}

      <FormSection title="Detalles">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField id="name" label="Nombre" required>
            <Input id="name" name="name" required maxLength={255} defaultValue={asset?.name ?? ''} />
          </FormField>
          <FormField id="kind" label="Tipo">
            <Select name="kind" defaultValue={asset?.kind ?? 'image'}>
              <SelectTrigger id="kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {assetKinds.map((k) => (
                  <SelectItem key={k} value={k}>
                    {assetLabels[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField
            id="tags"
            label="Etiquetas separadas por coma"
            className="md:col-span-2"
          >
            <Input id="tags" name="tags" defaultValue={asset?.tags.join(', ') ?? ''} />
          </FormField>
          <FormField id="notes" label="Notas" className="md:col-span-2">
            <Textarea
              id="notes"
              name="notes"
              rows={3}
              maxLength={5000}
              defaultValue={asset?.notes ?? ''}
            />
          </FormField>
        </div>
      </FormSection>

      <FormFeedback status={state.status} message={state.message} />

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>{asset ? 'Guardar cambios' : 'Subir activo'}</SubmitButton>
        {asset && (
          <Button
            type="submit"
            variant="destructive"
            name="operation"
            value="delete"
            formNoValidate
            disabled={pending}
            onClick={(e) => {
              if (
                !window.confirm(
                  '¿Eliminar este activo? Dejará de estar disponible para el cliente.',
                )
              )
                e.preventDefault();
            }}
          >
            Eliminar activo
          </Button>
        )}
      </div>
    </form>
  );
}
