'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  FormFeedback,
  FormField,
  FormSection,
  SubmitButton,
} from '@/components/ui/form-parts';
import { categories, type Kind } from '@/lib/purchases/validation';
import { saveAction, type ActionState } from './actions';

type Defaults = Record<string, string | number | null>;

const initial: ActionState = { status: 'idle' };

const dv = (v: string | number | null | undefined, fallback = '') => String(v ?? fallback);

const categoryOptions = categories.map(
  (c) => [c, c.charAt(0).toUpperCase() + c.slice(1)] as const,
);

export function RecordForm({
  kind,
  id,
  defaults = {},
  suppliers,
}: {
  kind: Kind;
  id?: string;
  defaults?: Defaults;
  suppliers: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(saveAction.bind(null, kind, id), initial);

  const amountValue = (key: string, fallback = '') => {
    const value = defaults[`${key}Cents`];
    return typeof value === 'number' ? (value / 100).toFixed(2) : fallback;
  };

  return (
    <form action={action} className="flex max-w-4xl flex-col gap-6" noValidate>
      {kind === 'proveedores' ? (
        <FormSection title="Datos del proveedor">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="name" label="Nombre" required>
              <Input
                id="name"
                name="name"
                required
                defaultValue={dv(defaults.name)}
                placeholder="Nombre o razón social"
              />
            </FormField>
            <FormField id="cif" label="CIF / NIF">
              <Input id="cif" name="cif" defaultValue={dv(defaults.cif)} placeholder="B12345678" />
            </FormField>
            <FormField id="email" label="Correo electrónico">
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={dv(defaults.email)}
                placeholder="facturas@proveedor.com"
              />
            </FormField>
            <FormField id="phone" label="Teléfono">
              <Input id="phone" name="phone" type="tel" defaultValue={dv(defaults.phone)} />
            </FormField>
          </div>
        </FormSection>
      ) : kind === 'facturas' ? (
        <>
          <FormSection title="Datos de la factura">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField id="supplierId" label="Proveedor" required className="md:col-span-2">
                <Select name="supplierId" defaultValue={dv(defaults.supplierId)} required>
                  <SelectTrigger id="supplierId">
                    <SelectValue placeholder="Selecciona un proveedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="number" label="Número de factura" required>
                <Input
                  id="number"
                  name="number"
                  required
                  defaultValue={dv(defaults.number)}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="category" label="Categoría">
                <Select name="category" defaultValue={dv(defaults.category, 'servicios')}>
                  <SelectTrigger id="category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map(([value, text]) => (
                      <SelectItem key={value} value={value}>
                        {text}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="issueDate" label="Fecha de emisión" required>
                <Input
                  id="issueDate"
                  name="issueDate"
                  type="date"
                  required
                  defaultValue={dv(defaults.issueDate)}
                  className="font-mono"
                />
              </FormField>
              <FormField id="dueDate" label="Fecha de vencimiento">
                <Input
                  id="dueDate"
                  name="dueDate"
                  type="date"
                  defaultValue={dv(defaults.dueDate)}
                  className="font-mono"
                />
              </FormField>
            </div>
          </FormSection>

          <FormSection title="Importes">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField id="baseAmount" label="Base imponible (€)" required>
                <Input
                  id="baseAmount"
                  name="baseAmount"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={amountValue('base')}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="vatRate" label="IVA (%)" required>
                <Input
                  id="vatRate"
                  name="vatRate"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={dv(defaults.vatRate, '21.00')}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="vatAmount" label="IVA soportado (€)" required>
                <Input
                  id="vatAmount"
                  name="vatAmount"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={amountValue('vat')}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="irpfRate" label="IRPF (%)" required>
                <Input
                  id="irpfRate"
                  name="irpfRate"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={dv(defaults.irpfRate, '0.00')}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="irpfAmount" label="Retención IRPF (€)" required>
                <Input
                  id="irpfAmount"
                  name="irpfAmount"
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  defaultValue={amountValue('irpf', '0.00')}
                  className="font-mono tnum"
                />
              </FormField>
              <FormField id="status" label="Estado">
                <Select name="status" defaultValue={dv(defaults.status, 'pending')}>
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendiente</SelectItem>
                    <SelectItem value="paid">Pagada</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>
            <p className="mt-3 text-xs text-[var(--color-fg-muted)]">
              El total se calcula al guardar: base + IVA − IRPF. Introduce los importes tal como
              figuran en la factura.
            </p>
          </FormSection>

          <FormSection title="Adjunto">
            <FormField
              id="pdf"
              label="PDF de la factura (opcional)"
              hint="Hasta 10 MB. Un nuevo PDF sustituye al adjunto actual."
            >
              <Input id="pdf" name="pdf" type="file" accept="application/pdf" />
            </FormField>
          </FormSection>
        </>
      ) : (
        <FormSection title="Datos de la suscripción">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField id="supplierId" label="Proveedor" required className="md:col-span-2">
              <Select name="supplierId" defaultValue={dv(defaults.supplierId)} required>
                <SelectTrigger id="supplierId">
                  <SelectValue placeholder="Selecciona un proveedor" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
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
                defaultValue={dv(defaults.name)}
                placeholder="Hosting producción"
              />
            </FormField>
            <FormField id="description" label="Descripción">
              <Input id="description" name="description" defaultValue={dv(defaults.description)} />
            </FormField>
            <FormField id="costAmount" label="Coste (€)" required>
              <Input
                id="costAmount"
                name="costAmount"
                type="number"
                required
                min={0}
                step="0.01"
                defaultValue={amountValue('cost')}
                className="font-mono tnum"
              />
            </FormField>
            <FormField id="billingCycle" label="Ciclo">
              <Select name="billingCycle" defaultValue={dv(defaults.billingCycle, 'monthly')}>
                <SelectTrigger id="billingCycle">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensual</SelectItem>
                  <SelectItem value="annual">Anual</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="nextBillingAt" label="Próxima renovación" required>
              <Input
                id="nextBillingAt"
                name="nextBillingAt"
                type="date"
                required
                defaultValue={dv(defaults.nextBillingAt)}
                className="font-mono"
              />
            </FormField>
            <FormField id="status" label="Estado">
              <Select name="status" defaultValue={dv(defaults.status, 'active')}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activa</SelectItem>
                  <SelectItem value="paused">Pausada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField id="category" label="Categoría">
              <Select name="category" defaultValue={dv(defaults.category, 'software')}>
                <SelectTrigger id="category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map(([value, text]) => (
                    <SelectItem key={value} value={value}>
                      {text}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
        </FormSection>
      )}

      {kind !== 'proveedores' && (
        <FormSection title="Notas">
          <FormField id="notes" label="Notas">
            <Textarea id="notes" name="notes" rows={3} defaultValue={dv(defaults.notes)} />
          </FormField>
        </FormSection>
      )}

      <FormFeedback status={state.status} message={state.message} />

      <div className="flex items-center gap-3">
        <SubmitButton>{id ? 'Guardar cambios' : 'Crear'}</SubmitButton>
        <Button asChild variant="secondary" type="button">
          <Link href={`/admin/compras/${kind}`}>Cancelar</Link>
        </Button>
      </div>
    </form>
  );
}
